import { run, stage } from './pass.ts'
import { clamp, lerp } from '../math.ts'
import { corroborate } from './locking.ts'
import type { Features } from './features.ts'
import { HZ, blur, mean, percentile, peak } from './curves.ts'

// Include long two-second beats in the same tempo path as faster music.
// At 28 BPM even a 9.3 s window can still see four coherent attacks.
const LOW=28, HIGH=224, STATES=HIGH-LOW+1
const HOP=Math.round(HZ*1.25)
const period=(bpm:number)=>60*HZ/bpm
export interface TempoPoint {
  time:number
  bpm:number
  confidence:number
}

export interface Pulse {
  beats:Float32Array
  /** One local estimate per detected pulse. The extra gameplay tail is excluded. */
  tempo:TempoPoint[]
  bpm:number
  pulseConfidence:number
}

function attacks(f:Features) {
  // Remove sustained energy and whiten over a moving window. This lets a
  // fingerpicked intro and a loud finale each vote in their own dynamic range.
  const positive=f.onset.map((v,i)=>Math.max(0,v-.63*(f.onset[i-1]||0))+
    .12*Math.max(0,f.flux[i]-(f.flux[i-3]||0)))
  const rms=blur(positive.map(a=>a*a),Math.round(1.33*HZ))
  const a=positive.map((v,i)=>Math.min(5.5,v/Math.sqrt(.00055+rms[i])))
  const floor=blur(a,Math.round(.7*HZ))
  const power=blur(f.loudness.map(x=>x**6),HZ)
  const white=a.map((v,i)=>{
    const level=Math.max(f.loudness[i],f.loudness[i+1]||0)
    const strength=clamp(level/(.008+1.34*power[i]**(1/6)))
    return (v-floor[i])*(.19+.81*strength)
  })
  const weight=a.map((v,i)=>Math.max(0,v-.72*floor[i]))
  const support=weight.map((v,i)=>
    .43*v+.21*((weight[i-1]||0)+(weight[i+1]||0))+.075*((weight[i-2]||0)+(weight[i+2]||0)))
  return {white,support}
}

// A tempogram is a series of short autocorrelations. Each lag uses all
// overlapping samples in the window. No fixed bar length enters this filter.
function localScores(signal:Float32Array,center:number){
  const half=Math.round(4.65*HZ)
  const lo=Math.max(0,center-half),hi=Math.min(signal.length,center+half)
  const n=hi-lo
  let energy=0
  for(let i=lo;i<hi;i++)energy+=signal[i]*signal[i]
  const maxLag=Math.min(Math.floor(n*.71),Math.ceil(period(LOW)*5)+5)
  const corr=new Float32Array(maxLag+3)
  if(energy>.001)for(let lag=7;lag<=maxLag;lag++){
    let sum=0
    for(let i=lo+lag;i<hi;i++)sum+=signal[i]*signal[i-lag]
    corr[lag]=sum/(energy*(1-.63*lag/n))
  }
  const at=(d:number)=>{
    if(d>=maxLag-1)return 0
    const base=Math.floor(d)
    return lerp(.62*corr[base]+.19*(corr[base-1]+corr[base+1]),
      .62*corr[base+1]+.19*(corr[base]+corr[base+2]),d-base)
  }
  const scores=new Float32Array(STATES)
  for(let j=0;j<STATES;j++){
    const bpm=j+LOW,p=period(bpm)
    const fundamental=at(p),halfway=at(p/2)
    let evidence=fundamental*1.22+.78*at(2*p)+.53*at(3*p)+.37*at(4*p)+.26*at(5*p)
    evidence+=.58*halfway+.16*at(p/3)
    // An equally strong pulse halfway through a long beat favours a faster
    // level. Unequal subdivisions (including swing) carry little penalty.
    const parity=clamp((halfway-.69*Math.max(.065,fundamental))/.11)
    evidence-=.84*parity*Math.max(0,halfway)*clamp((p-49)/15)
    const prior=Math.abs(Math.log(bpm/119))
    // At very long lags a whole bar can dominate a short, busy window.
    // Penalise weak long-period coincidences. Strong sparse attacks can
    // overcome this prior and the slow-level check handles quiet divisions.
    const longLag=clamp((p-period(54))/33)
    scores[j]=evidence*(1-.17*prior)-.04*prior-.24*longLag*clamp(1.48-fundamental*1.35)
  }
  return scores
}

const transition=new Float32Array(STATES*STATES)
for(let i=0;i<STATES;i++)for(let j=0;j<STATES;j++){
  const d=Math.abs(Math.log((i+LOW)/(j+LOW)))
  // Soft for rubato, increasing for abrupt changes, then capped to permit
  // a genuine cut to a new tempo after a break.
  transition[i*STATES+j]=Math.min(1.1+Math.min(.5,d),d*1.65+d*d*18)
}

function* tempogram(signal:Float32Array){
  const count=Math.ceil(signal.length/HOP)
  const back=new Uint8Array(count*STATES)
  const rows:Float32Array[]=[]
  let prev=new Float32Array(STATES),next=new Float32Array(STATES)
  for(let i=0;i<count;i++){
    if((i&7)===0)yield i/count
    const row=localScores(signal,i*HOP)
    rows.push(row)
    for(let j=0;j<STATES;j++){
      let best=-1e9,idx=0
      for(let k=0;k<STATES;k++){
        const score=prev[k]-transition[j*STATES+k]
        if(score>best){best=score;idx=k}
      }
      back[i*STATES+j]=idx
      next[j]=best+row[j]
    }
    const tmp=prev;prev=next;next=tmp
  }
  const grid=new Float32Array(count),confidence=new Float32Array(count)
  let state=prev.indexOf(Math.max(...prev))
  for(let i=count-1;i>=0;i--){
    const row=rows[i],a=row[state-1]||0,b=row[state],c=row[state+1]||0
    const refine=b>=a&&b>=c?clamp(.5*(a-c)/(a-2*b+c||1),-.5,.5):0
    grid[i]=period(state+LOW+refine)
    confidence[i]=clamp((b-.095)/.79)
    state=back[i*STATES+state]
  }
  function lookup(series:Float32Array,t:number) {
    const x=clamp(t/HOP,0,count-1),k=Math.floor(x)
    return lerp(series[k],series[Math.min(k+1,count-1)],x-k)
  }
  return {at:(t:number)=>lookup(grid,t),certainty:(t:number)=>lookup(confidence,t)}
}

/** Follow a single globally coherent sequence of attack times through the
 * local tempo estimates. Skipped notes and rests keep the clock advancing. */
function* align(support:Float32Array,map:import('./locking.ts').Evidence['map']) {
  const size=support.length
  const cost=new Float64Array(size),link=new Int32Array(size)
  let winner=0,best=-1e10
  for(let i=0;i<size;i++){
    if((i&511)===0)yield i/size
    const p0=map.at(i),p=map.at(i-p0*.5)
    let top=i<p*.99?0:-1e8,idx=-1
    // Centered analysis windows straddle a sudden edit. Allow the adjacent
    // stable tempos to compete here so the exact transition can land on an
    // attack instead of a window centre.
    for(let side=-1;side<=1;side++){
      const hypothesis=side===0?p:map.at(i-p0*.5+side*1.72*HOP)
      if(side!==0&&Math.abs(Math.log(hypothesis/p))<.145)continue
      const range=Math.min(i,Math.round(1.52*hypothesis))
      for(let k=Math.floor(hypothesis*.62);k<=range;k++){
        const deviation=Math.log(k/hypothesis)
        // Discount the reward for inserting extra pulses across a fill.
        // Over an interval at the estimated rate this correction sums to zero.
        const score=cost[i-k]-41*deviation*deviation-(side?.68:0)-1.2*(1-k/hypothesis)
        if(score>top){top=score;idx=i-k}
      }
    }
    link[i]=idx
    cost[i]=support[i]+top
    if(i>size-p0*1.07&&cost[i]>best){best=cost[i];winner=i}
  }
  const raw:number[]=[]
  for(let i=winner;i>=0;i=link[i])raw.push(i)
  raw.reverse()
  // Reduce 10 ms quantization jitter without straightening live tempo changes.
  return raw.map((k,i)=>{
    const a=raw[i-1],b=raw[i+1]
    if(a===undefined||b===undefined)return k
    return k+.14*clamp(a+b-2*k,-3,3)
  })
}

/** A quiet subdivision in a very slow passage can reach almost the same
 * peak as the main attack after onset whitening. Ask the unwhitened
 * envelopes whether alternate pulses consistently carry the energy.
 * Require agreement in both halves, including during a gradual ritardando. */
function slowLevel(f:Features,frames:number[]) {
  if(frames.length<18)return frames
  const gap=60*(frames.length-1)*HZ/(frames.at(-1)!-frames[0])
  if(gap<56||gap>=108)return frames
  const size=frames.map(k=>{
    const t=k/HZ
    return .55*peak(f.loudness,t,.04,.08)+.30*peak(f.energy,t,.04,.13)+.15*peak(f.bass,t,.05,.09)
  })
  let first=0,last=0,all=0
  for(let i=1;i<size.length-1;i+=2){
    const base=frames[i+1]-frames[i-1]
    if(Math.abs((frames[i]-frames[i-1])/base-.5)>.09)return frames
    const even=Math.min(size[i-1],size[i+1]),odd=size[i]
    const direction=even>.16&&odd<.47*even?1:odd>.16&&Math.max(size[i-1],size[i+1])<.47*odd?-1:0
    if(i*2<frames.length)first+=direction
    else last+=direction
    all++
  }
  if(Math.abs(first+last)<.8*all||first*last<=0||Math.min(Math.abs(first),Math.abs(last))<.32*all)return frames
  return frames.filter((_,i)=>i%2===Number(first<0))
}

export function* pulseSteps(f:Features) {
  const {white,support}=attacks(f)
  const start={map:yield* stage(tempogram(white),0,.52),support}
  const base=yield* stage(align(support,start.map),.52,.72)
  const enhanced=corroborate(f,base,start)
  const map=enhanced.map
  let frames=enhanced===start?base:yield* stage(align(enhanced.support,map),.76,.98)
  frames=slowLevel(f,frames)
  const onsetStrength=frames.map(t=>peak(f.onset,t/HZ,.03,.046))
  const level=mean(onsetStrength)
  let confidence=frames.map((t,i)=>map.certainty(t)*(.43+.57*clamp(onsetStrength[i]/Math.max(.09,level))))
  if(mean(confidence)<.042||f.duration<1.6){
    // No reliable pulse. Use a neutral time grid for navigation.
    // Its zero confidence prevents it inventing bars or accents.
    frames=Array.from({length:Math.max(1,Math.ceil(f.duration*2))},(_,i)=>i*HZ/2)
    confidence=frames.map(()=>0)
  }
  const tempo:TempoPoint[]=frames.map((frame,i)=>{
    const lo=Math.max(0,i-5),hi=Math.min(frames.length-1,i+5)
    const period=hi>lo?(frames[hi]-frames[lo])/(hi-lo):HZ/2
    return {time:frame/HZ,bpm:60*HZ/period,confidence:confidence[i]}
  })
  const stable=tempo.filter(x=>x.confidence>.19)
  const median=percentile((stable.length?stable:tempo).map(x=>x.bpm),.5)
  const bpm=Math.abs(median-Math.round(median))<.32?Math.round(median):Math.round(median*10)/10
  const endPeriod=period(tempo[tempo.length-1].bpm)
  const end=frames[frames.length-1]
  for(let i=1;i<=18;i++)frames.push(end+i*endPeriod)
  return {beats:Float32Array.from(frames,t=>t/HZ),tempo,bpm,pulseConfidence:mean(confidence)}
}

export function pulses(...params:Parameters<typeof pulseSteps>){return run(pulseSteps(...params))}
