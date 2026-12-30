import { rhythm, sample, scenePulse, type Chart, type Rhythm } from '../analysis.ts'
import { local } from '../music/changes.ts'
import { beatMix } from '../music/timing.ts'
import { clamp, lerp, smooth } from '../math.ts'
import { BANDS, readSpectrum } from '../spectrum.ts'

// Delay the same light front into the scene. The lane clock is never retimed.
export const travelTime=[0,.092,.203,.302] as const

/** A score-time filter, independent of render cadence, pause history and seeks.
 * Wide-area light uses a slower envelope than the localized moving edge. */
export class Resonance {
  bands=new Float32Array(BANDS.length)
  tone=new Float32Array(4)
  front=new Float32Array(4)
  // Low pressure, continuous line, percussive edge, broad entrance.
  // Never borrow the phase of a navigation grid for these responses.
  arrangement=new Float32Array(4)
  contour=0
  skyline=new Float32Array(32)
  private temp=new Float32Array(BANDS.length)

  read(chart:Chart,time:number,b:Rhythm,reduced:boolean) {
    const bins=this.bands,tone=this.tone
    bins.fill(0)
    tone.fill(0)
    this.contour=0
    // A compact triangle kernel compensates for the 25 Hz spectrum clock.
    // Zero phase keeps a phrase summit and its lighting registered in time.
    for(let i=-5;i<=5;i++){
      const t=time+i*(reduced?.091:.042),weight=(6-Math.abs(i))/36
      const input=readSpectrum(chart.spectrum,t,this.temp)
      for(let j=0;j<input.length;j++)bins[j]+=weight*input[j]
      tone[0]+=weight*sample(chart.bass,t)
      tone[1]+=weight*sample(chart.mids,t)
      tone[2]+=weight*sample(chart.sparkle,t)
      tone[3]+=weight*sample(chart.energy,t)
      this.contour+=weight*sample(chart.contour,t)
    }
    // A window onto both sides of the current musical moment. The sky
    // traces roughly one breath of the melody, including what's coming up.
    // The sample kernel spans adjacent control points to avoid discontinuities.
    const trace=this.skyline
    for(let i=0;i<trace.length;i++){
      const t=time+(i-15.5)*.24
      const value=(at:number)=>.7*sample(chart.contour,at)+.3*(sample(chart.energy,at)-.5)
      const reach=reduced?.26:.118
      trace[i]=.33*value(t)+.235*(value(t-reach)+value(t+reach))+.1*(value(t-2*reach)+value(t+2*reach))
    }
    const active=smooth(.018,.58,tone[3]+.29*b.expression)
    for(let j=0;j<bins.length;j++)bins[j]=clamp(bins[j])*active
    for(let j=0;j<3;j++)tone[j]*=active
    this.contour*=active
    const story=chart.listening?.story,p=story?.performance
    const lanes=this.arrangement
    lanes.fill(0)
    if(!reduced&&p){
      // These short centered windows remain identical after a pause or seek.
      // Contrast a lead with its bed. A compressor alone is not a solo.
      for(let j=-4;j<=4;j++){
        const w=(5-Math.abs(j))/25
        const t=time+j*.142
        lanes[0]+=w*local(p.low,t)
        lanes[1]+=w*(.74*local(p.flight,t)+.58*local(p.solo,t))
        lanes[3]+=w*.53*local(p.change,t)
      }
      lanes[2]=.34*local(p.accents,time)+.24*local(p.accents,time-.105)+
        .24*local(p.accents,time+.105)+.18*local(p.accents,time-.203)
      const changes=story.chapters?.starts
      if(changes?.length){
        // A shared light front opens across the skyline for a real turn,
        // starting a little before it, then cooling over the next phrase.
        let lo=0,hi=changes.length
        while(lo<hi){
          const j=(lo+hi)>>>1
          if(changes[j]<time-4.8)lo=j+1
          else hi=j
        }
        for(let i=lo;i<changes.length&&changes[i]<time+1.6;i++){
          const t=changes[i],age=time-t
          if(t<.5||t>=chart.duration-.5)continue
          const glow=smooth(-1.6,.25,age)*(1-smooth(.25,4.8,age))
          lanes[3]=Math.max(lanes[3],glow*(.36+.64*local(story.changes.novelty,t)))
        }
      }
      for(let i=0;i<4;i++)lanes[i]=clamp(lanes[i])*active
    }
    for(let i=0;i<travelTime.length;i++) {
      if(reduced||time<travelTime[i]){this.front[i]=0;continue}
      const q=i?rhythm(chart,time-travelTime[i]):b
      // Above three beats per second keep the detail on the HUD. Land
      // follows the slow phrase envelope, without flashing on subdivisions.
      const grid=beatMix(q.lock)
      const rate=smooth(1/3,.395,q.period)
      const flowing=clamp(.65*q.expression+.16*q.energy+.13*q.release)
      const weight=grid*(1-rate)
      this.front[i]=active*smooth(0,.071,time-travelTime[i])*lerp(scenePulse(q),flowing,weight)
    }
    return this
  }
}
