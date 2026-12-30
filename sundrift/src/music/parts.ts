/** Nine independent activity lanes. Keep evidence, an assertion and its
 * musical role separate. A voice estimate and a bass timbre are not
 * identities. Soft estimates are calibrated on controls, not on this song. */
import { clamp, lerp } from '../math.ts'
import { MIX, READOUT, SLOT } from './timbre.ts'
import { SOURCES } from './field.ts'
import { COLOR, GLOBAL, LOCAL } from './color.ts'
import { blur, HZ } from './curves.ts'
import type { Transient } from './transients.ts'

export const instruments=['bass','guitar','piano','synth','strings','vocals','kick','snare','cymbals'] as const
export type Instrument=typeof instruments[number]
export const PACE=25
const DRUM=6,VOICE=5,MAX=255

export interface Lane {
  instrument:Instrument
  /** Unsigned fractions of 255 at 25 Hz. Exact drum attacks remain in
   * the higher resolution transient lane. */
  confidence:Uint8Array
  onset:Uint8Array
  sustain:Uint8Array
  prominence:Uint8Array
  /** Conservative operating point. 256 means abstain. */
  threshold:number
}
export interface Entry {
  instrument:Instrument
  start:number
  peak:number
  end:number
  strength:number
  support:number
  attack:number
  /** Conservative support on this source, separate from a broad gesture. */
  confirmed:boolean
}
export interface Parts {
  profile:'acoustic'|'temporal'
  lanes:Lane[]
  entries:Entry[]
  /** Research-only soft evidence. Never interpreted as a human label or
   * a scoring event. Zero on a missing track does not imply no singer. */
  experimental:null|{
    speech:Uint8Array
    /** [frame * 4 + observed line]. 255 in part means unknown. */
    voice:Uint8Array
    reliability:Uint8Array
    part:Uint8Array
  }
  /** Independent activity of the strongest observed line of each type. */
  affinity:Uint8Array
}
export interface DecisionRule {ab:number[];op:number;high:number}
export function tables(policy:DecisionRule[]){
  if(policy.length!==17)throw Error('Missing activity settings')
  return policy.map(({ab,op,high})=>{
    if(ab.length!==2||ab.some(q=>!Number.isFinite(q)||Math.abs(q)>20)||
      ![op,high].every(q=>Number.isInteger(q)&&q>0&&q<=256))throw Error('Invalid activity setting')
    const lookup=Uint8Array.from({length:256},(_,i)=>{
      const x=clamp(i,.5,254.5)
      const z=ab[0]*Math.log(x/(255-x))+ab[1]
      return Math.floor(.5+MAX/(1+Math.exp(-z)))
    })
    return {op,high,lookup}
  })
}
type Policy=ReturnType<typeof tables>
export type Posterior={values:Uint8Array;policy:Policy;inputs:Int8Array}
export const unit=(x:number)=>Math.round(MAX*clamp(x))

export function level(x:Uint8Array,time:number){
  const u=clamp(time*PACE,0,x.length-1)
  const a=Math.floor(u)
  return lerp(x[a],x[Math.min(x.length-1,a+1)],u-a)/MAX
}

/** Resolve start/end from local probabilities, without borrowing timing
 * from the pulse estimator. Keep soft entries separate from assertions. */
function* gestures(lanes:Lane[],raw:Posterior,onset:Float32Array,duration:number){
  const entries:Entry[]=[]
  const {policy,values}=raw
  for(let k=0;k<DRUM;k++){
    const lane=lanes[k],confidence=lane.confidence,n=confidence.length
    const rise=Math.max(54,policy[k].op),fall=.70*rise
    const track=blur(Float32Array.from(confidence),2)
    for(let i=0;i<n;){
      if((i&511)===0)yield (k+i/n)/DRUM
      if(track[i]<rise){i++;continue}
      let a=i,b=i
      while(a>0&&a>i-4&&track[a-1]>=fall)a--
      let size=0,total=0,strength=0,high=0,good=0
      for(;i<n&&i-b<=4;i++){
        if(track[i]<fall)continue
        size++;b=i;total+=track[i]
        high+=+(track[i]>=policy[k].high)
        good+=+(track[i]>=rise)
        strength+=lane.prominence[i]
      }
      if(size<4||good<3)continue
      const start=a/PACE,end=Math.min(duration,(b+1)/PACE)
      const support=total/(size*MAX)
      // Select a real measured onset nearby when available. Otherwise the
      // entrance remains a soft gesture, ineligible for a precision cue.
      let cue=start,best=0,attack=0
      const first=Math.max(0,Math.floor((start-.12)*HZ))
      const last=Math.min(onset.length-1,Math.floor((Math.min(end,start+.22))*HZ))
      for(let j=first;j<=last;j++){
        const frame=clamp(Math.round(j*PACE/HZ),0,n-1)
        const edge=values[frame*READOUT+8+k]/MAX
        const quality=onset[j]*(.74+.26*edge)*(1-.48*clamp(Math.abs(j/HZ-start)/.20))
        if(quality>best){best=quality;cue=j/HZ;attack=onset[j]}
      }
      const confirmed=k!==VOICE&&high>=4&&high>=.26*size
      entries.push({instrument:lane.instrument,start:Math.min(start,cue),peak:cue,end,
        strength:strength/(size*MAX),support,confirmed,attack})
      const f=clamp(Math.round(cue*PACE),0,n-1)
      lane.onset[f]=Math.max(lane.onset[f],unit(support*(.62+.38*attack)))
      for(let j=a;j<=b;j++){
        const sound=Math.min(1,(j-a+1)/5,(b-j+1)/3,(b-a+1)/12)
        lane.sustain[j]=Math.round(sound*track[j])
      }
    }
  }
  return entries.sort((a,b)=>a.peak-b.peak)
}
function drums(lanes:Lane[],events:Transient[]){
  for(const h of events){
    const l=lanes[DRUM+(h.kind==='impact'?0:h.kind==='strike'?1:2)]
    const n=l.confidence.length
    const start=Math.min(n-1,Math.max(0,Math.round(h.peak*PACE)))
    const end=Math.min(n,Math.max(start+1,Math.ceil(h.end*PACE)))
    const p=unit(h.evidence),strength=unit(h.strength*h.evidence)
    l.onset[start]=Math.max(l.onset[start],strength)
    for(let f=start;f<end;f++){
      const decay=1-(f-start)/(end-start)
      l.confidence[f]=Math.max(l.confidence[f],p)
      l.sustain[f]=Math.max(l.sustain[f],Math.round(p*decay))
      l.prominence[f]=Math.max(l.prominence[f],Math.round(strength*decay))
    }
  }
}

export function* partSteps(n:number,transients:Transient[],onset:Float32Array,duration:number,model?:Posterior,
  primary?:Int8Array):Generator<number,Parts,void>{
  const lanes=instruments.map((instrument,k):Lane=>({
    instrument,confidence:new Uint8Array(n),onset:new Uint8Array(n),
    prominence:new Uint8Array(n),sustain:new Uint8Array(n),
    threshold:k>=DRUM?Math.round(.7*MAX):model?.policy[k].high??256
  }))
  const affinity=new Uint8Array(n*DRUM)
  drums(lanes,transients)
  if(!model)return {profile:'acoustic',lanes,entries:[],affinity,experimental:null}
  const {policy,values,inputs}=model
  if(n*COLOR!==inputs.length||n*READOUT!==values.length)throw Error('Missing activity frames')
  const speech=new Uint8Array(n)
  const voice=new Uint8Array(n*SOURCES),reliability=voice.slice(),part=voice.slice().fill(255)
  for(let f=0;f<n;f++){
    if((f&255)===0)yield .63*f/n
    const base=READOUT*f,i=f*COLOR
    // Identically silent windows do not vote even if a model bias is high.
    let audible=false
    for(let k=0;k<GLOBAL;k++)if(inputs[i+k]){audible=true;break}
    if(!audible)continue
    for(let j=0;j<SOURCES;j++){
      const m=i+GLOBAL+j*LOCAL
      if(!inputs[m+16])continue
      const x=base+MIX+j*SLOT,p=f*SOURCES+j
      const valid=policy[16].lookup[values[x+8]]
      reliability[p]=valid
      voice[p]=policy[8+VOICE].lookup[values[x+VOICE]]
      // Per-line presence is conditional on a correct pitch. Require
      // independent agreement with the full mixture before an assertion.
      let best=-1,high=0,second=0
      for(let k=0;k<DRUM;k++){
        const a=policy[8+k].lookup[values[x+k]]
        const score=Math.round(a*(valid/MAX)*(.54+.46*inputs[m+19]/127))
        const slot=f*DRUM+k
        const contribution=primary?.[f]===j?score:Math.round(.73*score)
        affinity[slot]=Math.max(affinity[slot],contribution)
        if(a>high){second=high;best=k;high=a}
        else if(a>second)second=a
      }
      if(best>=0&&best!==VOICE&&valid>=policy[16].high&&high>=policy[8+best].high&&high-second>36&&
        policy[best].lookup[values[base+best]]>=policy[best].high)part[p]=best
    }
    speech[f]=policy[6].lookup[values[base+6]]
    for(let k=0;k<DRUM;k++){
      const lane=lanes[k],c=policy[k].lookup[values[base+k]]
      lane.confidence[f]=c
      const energy=values[base+16+k]/MAX
      const foreground=affinity[f*DRUM+k]/MAX
      // Power is a source share estimate. Presence, foreground motion and
      // a short quiet entry can outweigh a momentarily louder backing part.
      lane.prominence[f]=unit((.32+.68*c/MAX)*(.61*energy+.26*foreground+.13*c/MAX))
      lane.onset[f]=unit(values[base+8+k]/MAX*(.27+.73*c/MAX))
    }
  }
  const spans=gestures(lanes,model,onset,duration)
  for(;;){
    const it=spans.next()
    if(it.done)return {profile:'temporal',lanes,entries:it.value,affinity,
      experimental:{speech,voice,reliability,part}}
    yield .63+.37*it.value
  }
}
