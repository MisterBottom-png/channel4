import { clamp, lerp, smooth } from '../math.ts'
import { average, blur, HZ, indexAt, mean, percentile, sample } from './curves.ts'
import type { Features } from './features.ts'
import type { Evidence } from './beat-model.ts'
import type { Pulse } from './pulse.ts'
import { localProbability } from './tracker.ts'

export interface NoteAttack {time:number, strength:number}
export type TimingMode='beat'|'transition'|'free'
export interface TimingSpan {start:number;end:number;mode:TimingMode}
export interface Timing {
  /** Continuous influence of the clock. The stored grid is still available
   * for research and navigation even where it has no authority over play. */
  beatWeight:Float32Array
  expression:Float32Array
  attacks:NoteAttack[]
  timing:TimingSpan[]
}
export const timingMode=(weight:number):TimingMode=>weight>=.86?'beat':weight<=.14?'free':'transition'
export function lockAt(c:{beatWeight?:Float32Array,pulseConfidence?:number},time:number){
  if(c.pulseConfidence===0)return 0
  // Old exported charts predate the continuous lane.
  return c.beatWeight?sample(c.beatWeight,time):1
}

// Raw influence controls the inspector and the timing prompt. At the
// very edges of the crossfade the quieter source is completely absent.
export const beatMix=(weight:number)=>smooth(.14,1,weight)

/** Independent time-domain landmarks. Rank the initial attack over its
 * local floor, include soft register/dynamic entrances and suppress echoes.
 * The result doesn't depend on a tempo estimate, measure or model. */
export function gestures(f:Features){
  const n=f.onset.length
  const loud=blur(f.energy,12),color=blur(f.contour,15)
  const burst=f.onset.map((v,i)=>{
    const a=Math.max(0,i-15),b=Math.min(n-1,i+15)
    const rise=Math.max(0,loud[b]-loud[a])
    const turn=Math.abs(color[b]-color[a])
    return .57*v+.24*f.flux[i]+.56*rise+.12*turn*f.voicing[i]
  })
  const floor=blur(burst,96)
  const candidates:NoteAttack[]=[]
  for(let i=1;i<n-1;i++){
    const v=burst[i]
    if(v<=burst[i-1]||v<burst[i+1]||v<.044||v<1.17*floor[i])continue
    const contrast=(v-floor[i])/(.18+floor[i])
    const strength=clamp(.65*v+.29*contrast+.13*loud[i])
    if(strength>=.12)candidates.push({time:i/HZ,strength})
  }
  candidates.sort((a,b)=>b.strength-a.strength)
  const occupied=new Uint8Array(n),attacks:NoteAttack[]=[]
  const shape=new Float32Array(n)
  for(const a of candidates){
    const i=Math.round(a.time*HZ)
    if(occupied[i])continue
    attacks.push(a)
    occupied.fill(1,Math.max(0,i-31),i+32)
    for(let j=Math.max(0,i-23);j<Math.min(n,i+115);j++){
      const u=(j-i)/(j<i?12:48)
      shape[j]=Math.max(shape[j],a.strength*Math.exp(-u*u))
    }
  }
  attacks.sort((a,b)=>a.time-b.time)
  const expression=blur(shape.map((v,i)=>clamp(.54*v+.27*loud[i]+.11*f.bass[i]+
    .08*f.sparkle[i]+.11*Math.abs(color[i])*f.voicing[i])),10)
  return {attacks,expression}
}

/** Compare several adjacent intervals, separately scoring acoustic
 * periodicity and neural agreement *at this level and phase*. A displaced
 * or subdivided guide has little contrast. Pulses during silence count
 * towards neither timing nor charge, regardless of tracker confidence. */
export function confidenceLane(f:Features,p:Pulse,e?:Evidence) {
  if(p.pulseConfidence===0)return new Float32Array(f.onset.length)
  const {beats,tempo}=p
  const gaps=tempo.map((tp,i)=>beats[i+1]-tp.time)
  const quality=tempo.map((tp,i)=>{
    const t=tp.time
    const d=percentile(gaps.slice(Math.max(0,i-4),i+5),.5)
    let q=0,hits=0,between=0,regular=0,count=0
    const radius=clamp(3.55*d,1.8,4.6)
    for(let j=indexAt(beats,t-radius);j<tempo.length&&beats[j]<=t+radius;j++){
      if(beats[j]<t-radius)continue
      q+=tempo[j].confidence
      regular+=1-smooth(.09,.31,Math.abs(Math.log(gaps[j]/d)))
      if(e){
        hits+=localProbability(e.beat,beats[j],2)
        between+=localProbability(e.beat,beats[j]+.5*gaps[j],2)
      }
      count++
    }
    const acc=smooth(.105,.43,q/count)
    const matching=smooth(.56,.91,hits/count)*smooth(.28,.70,(hits-between)/count)
    const consistent=smooth(.47,.91,regular/count)*smooth(1,4,count)
    const activity=average(f.energy,t-radius,t+radius)+1.55*average(f.onset,t-radius,t+radius)
    return Math.max(acc,matching)*consistent*smooth(.018,.1,activity)
  })
  const raw=new Float32Array(f.onset.length)
  for(let i=0;i<tempo.length;i++){
    const lo=i?Math.round(.5*HZ*(beats[i-1]+beats[i])):0
    const hi=i+1<tempo.length?Math.round(.5*HZ*(beats[i]+beats[i+1])):raw.length
    raw.fill(quality[i],lo,hi)
  }
  // Suppress short undecided islands in either direction. A change in the
  // binary state is only used to centre a continuous offline crossfade.
  const decision=blur(raw,94)
  let locked=decision[0]>.46
  for(let i=0;i<decision.length;i++){
    const v=decision[i]
    if(v>.59)locked=true
    if(v<.29)locked=false
    raw[i]=Number(locked)
  }
  const sustained=blur(raw,142).map(v=>+(v>=.5))
  // End the lock through long rests, even if a model extrapolated over them.
  const sounding=blur(f.energy.map((v,i)=>v+1.6*f.onset[i]),143)
  const audible=sustained.map((v,i)=>v*smooth(.008,.066,sounding[i]))
  return blur(blur(audible,93),48).map(v=>clamp(v))
}
export function timingSpans(lane:Float32Array,duration:number){
  const timing:TimingSpan[]=[]
  for(let i=0;i<lane.length;i++){
    const mode=timingMode(lane[i])
    const last=timing.at(-1)
    if(!last||last.mode!==mode){
      if(last)last.end=i/HZ
      timing.push({start:i/HZ,end:duration,mode})
    }
  }
  return timing
}
export function timingFor(f:Features,p:Pulse,e?:Evidence):Timing {
  const beatWeight=confidenceLane(f,p,e)
  return {beatWeight,...gestures(f),timing:timingSpans(beatWeight,f.duration)}
}

/** Use only confident intervals in a whole-song tempo description. */
export function tempoSummary(c:Pulse&Partial<Timing>){
  const trusted=c.tempo.filter(x=>lockAt(c,x.time)>=.86).map(x=>x.bpm)
  const fraction=c.beatWeight?mean(c.beatWeight):1
  const bpm=trusted.length?percentile(trusted,.5):0
  return {fraction,bpm,low:percentile(trusted,.08),high:percentile(trusted,.92)}
}
/** A beat can brighten the scene quickly without resetting a sawtooth at
 * the instant of the attack. Both sides meet at the same value and slope. */
export function beatShape(phase:number){
  return Math.max(Math.exp(-((phase/.185)**2)),Math.exp(-(((1-phase)/.073)**2)))
}
export function expressivePulse(weight:number,periodic:number,expression:number){
  return lerp(expression,periodic,weight)
}
