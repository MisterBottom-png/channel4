import { rhythm, sample, scenePulse, type Chart, type Rhythm } from '../analysis.ts'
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
  contour=0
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
    const active=smooth(.018,.58,tone[3]+.29*b.expression)
    for(let j=0;j<bins.length;j++)bins[j]=clamp(bins[j])*active
    for(let j=0;j<3;j++)tone[j]*=active
    this.contour*=active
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
