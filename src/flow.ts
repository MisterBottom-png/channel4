import { beatMix, lockAt } from './music/timing.ts'
import { portion } from './music/changes.ts'
import type { Chart } from './analysis.ts'
import { average, indexAt } from './music/curves.ts'
import { clamp, lerp, smooth } from './math.ts'
import { dynamics, type Dynamics } from './dynamics.ts'
import { CURRENT } from './swell.ts'

/** One continuous translation of the whole ocean. Longer faces provide
 * more board travel relative to the water. A faster current carries both
 * the rider and the waves past the landscape. Neither changes song time. */
const INTERVAL=.5
const EXTRA=7.6
function propulsion(c:Chart,t:number,shape:Dynamics) {
  // Integrate pulse over a short window to reject isolated double/half
  // estimates. Uncertain timing defers to the sound's transient density.
  const a=Math.max(0,t-1.6),b=Math.min(c.duration,t+1.6)
  let weight=0,bpm=0
  for(let i=indexAt(c.beats,a);i<c.tempo.length&&c.tempo[i].time<=b;i++){
    const p=c.tempo[i]
    const w=beatMix(lockAt(c,p.time))*(.05+p.confidence)*(1-.48*clamp(Math.abs(t-p.time)/1.6))
    weight+=w
    bpm+=w*clamp(p.bpm,28,216)
  }
  const pace=bpm/Math.max(.001,weight)
  const activity=average(c.energy,a,b)
  const detail=average(c.sparkle,a,b)
  const events=average(c.onset,a,b)
  const drums=average(c.flux,a,b)
  const density=clamp(.65*smooth(.054,.254,events)+.35*smooth(.125,.52,drums))
  const certainty=beatMix(lockAt(c,t))*clamp(weight/.4)
  const pulse=lerp(density,smooth(78,182,pace),certainty)
  // Compare sustained sound and transient rate with the whole recording.
  // Leave the beat estimate alone as the arrangement thins or swells.
  const build=average(c.anticipation,a,b)
  const drive=.61*pulse+.15*density+.17*activity+.07*detail+
    .226*shape.weight(t)+.146*shape.rush(t)+.11*build
  // Keep rests quiet, while allowing a quick return when the part comes in.
  const active=.54+.46*smooth(.08,.51,activity+.21*density)
  const d=c.listening?.story?.changes
  const surge=d ? .056*(portion(d.current,a,b)-.45)+.052*portion(d.ramp,a,b) : 0
  return clamp(active*(drive+surge))
}
export class Tide {
  readonly interval=INTERVAL
  readonly speeds:Float32Array
  private metres:Float64Array
  constructor(chart:Chart,shape=dynamics(chart)) {
    const n=Math.ceil(chart.duration/INTERVAL)+1
    this.speeds=new Float32Array(n)
    this.metres=new Float64Array(n)
    for(let i=0;i<n;i++){
      const d=propulsion(chart,Math.min(chart.duration,i*INTERVAL),shape)
      this.speeds[i]=CURRENT+EXTRA*d**1.28
      if(i)this.metres[i]=this.metres[i-1]+INTERVAL*.5*(this.speeds[i]+this.speeds[i-1])
    }
  }
  speed(t:number){
    const u=clamp(t/INTERVAL,0,this.speeds.length-1)
    const i=Math.min(Math.floor(u),this.speeds.length-2)
    return lerp(this.speeds[i],this.speeds[i+1],smooth(0,1,u-i))
  }
  drive(t:number){return clamp((this.speed(t)-CURRENT)/EXTRA)}
  /** Integral of the interpolated velocity. A seek or low frame rate must
   * not move a cliff or a phrase marker relative to its breaking wave. */
  displacement(t:number){
    const u=t/INTERVAL,i=clamp(Math.floor(u),0,this.speeds.length-1)
    if(u<0||i===this.speeds.length-1)return this.metres[i]+(u-i)*INTERVAL*this.speeds[i]
    const f=u-i
    return this.metres[i]+INTERVAL*(this.speeds[i]*f+(this.speeds[i+1]-this.speeds[i])*f*f*f*(1-.5*f))
  }
}
