import { clamp, lerp } from '../math.ts'
import { mean, percentile, indexAt, peak } from './curves.ts'
import type { Evidence } from './beat-model.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'

const FPS=50
const sigmoid=(x:number)=>1/(1+Math.exp(-x))
const silence=-100
export interface Activation {
  time:number
  probability:number
}
function maxima(logits:Float32Array){
  const events:Activation[]=[]
  for(let i=0;i<logits.length;i++){
    const a=logits[i]
    if(!(a>0))continue
    let best=true
    for(let j=Math.max(0,i-3);j<=i+3&&j<logits.length;j++){
      if(logits[j]>a||j<i&&logits[j]===a){best=false;break}
    }
    if(best)events.push({time:i/FPS,probability:sigmoid(a)})
  }
  return events
}
/** Merge doubled peaks less than a plausible beat interval apart. Only
 * competing local maxima are removed. A gap is never filled on this path. */
function separate(events:Activation[]){
  const keep:Activation[]=[]
  for(const item of events){
    const prev=keep.at(-1)
    if(prev&&item.time-prev.time<.168){
      if(prev.probability<item.probability)keep[keep.length-1]=item
    }else keep.push(item)
  }
  return keep
}
export function localProbability(signal:Float32Array,t:number,r=3){
  let x=silence
  const i=Math.round(t*FPS)
  for(let j=Math.max(0,i-r);j<=i+r&&j<signal.length;j++)x=Math.max(x,signal[j])
  return sigmoid(x)
}
interface CycleEstimate {pulses:number,phase:number,score:number,support:number}
/** Meter-independent posterior evaluated on a proposed pulse grid.
 * Score both the predicted bar hits explained by a cycle and the expected
 * hits the model confirmed. This penalises systematic half/double-bar errors. */
export function barPosterior(levels:ArrayLike<number>,first=0,last=levels.length) {
  let total=0
  for(let i=first;i<last;i++)total+=levels[i]
  const candidates:CycleEstimate[]=[]
  for(let n=2;n<=12&&last-first>=n*2.35;n++){
    for(let phase=0;phase<n;phase++){
      let trueMass=0,count=0
      for(let j=first+(phase+n-first%n)%n;j<last;j+=n){trueMass+=levels[j];count++}
      const agreement=2*trueMass/(count+total+.00001)
      const contrast=trueMass/Math.max(1,count)-(total-trueMass)/Math.max(1,last-first-count)
      const score=agreement*clamp(contrast*1.52)*clamp(total/2.5)
      candidates.push({pulses:n,phase,score,support:trueMass})
    }
  }
  candidates.sort((a,b)=>b.score-a.score)
  return candidates
}

/** Decode the neural evidence alone. This is also the exact branch used
 * for the independent, audio-free, released-activation benchmark. */
export function decodeEvidence(e:Evidence) {
  const events=separate(maxima(e.beat))
  const times=Float32Array.from(events,x=>x.time)
  const levels=times.map(t=>localProbability(e.bar,t))
  const groups=barPosterior(levels)
  const cycle=groups[0]
  const unambiguous=cycle&&cycle.score>.65&&cycle.score-(groups[1]?.score||0)>.085
  const downbeats:number[]=[]
  let repairs=0
  for(let i=0;i<times.length;i++){
    const raw=levels[i]>.5
    let use=raw
    if(unambiguous&&cycle.score>.76){
      const on=(i-cycle.phase)%cycle.pulses===0
      // Only repair uncertain decisions between corroborating bars. A
      // confident off-grid boundary can be a genuine change of grouping.
      const prev=levels[i-cycle.pulses],next=levels[i+cycle.pulses]
      if(on&&prev>.65&&next>.65&&levels[i]>.15)use=true
      if(!on&&raw&&levels[i]<.61&&prev<.15&&next<.15)use=false
    }
    if(use!==raw)repairs++
    if(use)downbeats.push(times[i])
  }
  const spans=times.slice(1).map((t,i)=>t-times[i])
  const interval=percentile(spans,.5)
  const regularity=mean(spans.map((s,i)=>{
    const median=percentile(spans.slice(Math.max(0,i-5),i+6),.5)
    return clamp(1.43-Math.abs(Math.log(s/median))*4.7)
  }))
  const confidence=mean(events.map(e=>e.probability))
  const coverage=clamp(times.length*interval/(e.beat.length/FPS))
  const quality=regularity*confidence*Math.sqrt(coverage)
  return {times,downbeats:Float32Array.from(downbeats),levels,interval,regularity,coverage,
    confidence,quality,cycle:unambiguous?cycle:null,repairs}
}
export type Decoded=ReturnType<typeof decodeEvidence>

function nearest(times:Float32Array,t:number){
  const j=indexAt(times,t)
  return j+1<times.length&&Math.abs(t-times[j])>Math.abs(times[j+1]-t)?j+1:j
}
/**
 * Are successive neural beats a sustained, lower-level selection from
 * the finer acoustic grid? Each interval must resolve independently.
 * A local fill, one missing beat or an off-beat echo cannot vote twice.
 * No assumed number of beats per bar. Preserve an odd grouping when a
 * slower clock would alternate between the two sides of the fine grid.
 */
export function subdivision(p:Pulse,guide:Decoded,e:Evidence) {
  const {times,downbeats,quality,coverage}=guide
  if(times.length<12||downbeats.length<3||quality<=.67||coverage<=.74)return 1
  const ratio=p.bpm*guide.interval/60
  const n=Math.round(ratio)
  if(n<2||n>4||Math.abs(Math.log(ratio/n))>=.12)return 1
  const grid=p.beats.subarray(0,p.tempo.length)
  if(grid.length<times.length)return 1
  let consecutive=0,supported=0,inner=0,strength=0,other=0,last=-1
  let early=0,late=0
  for(let i=0;i<times.length;i++){
    const t=times[i],j=nearest(grid,t)
    const span=p.beats[j+1]-p.beats[j]
    const close=Math.abs(t-grid[j])<=Math.min(.07,.25*span)
    if(close){
      strength+=localProbability(e.beat,grid[j])
      supported++
      if(i&&last>=0&&j-last===n){
        consecutive++
        if(i*2<times.length)early++
        else late++
        for(let k=last+1;k<j;k++){
          other+=localProbability(e.beat,grid[k])
          inner++
        }
      }
    }
    last=close?j:-1
  }
  // Require agreement over both halves and strong posterior contrast
  // between the proposed pulse and the notes inside each pulse.
  if(supported<.75*times.length||consecutive<.67*(times.length-1)
    ||Math.min(early,late)<.25*(times.length-1)||!inner)return 1
  if(strength/supported<.65||other/inner>.2)return 1
  // A neural downbeat alternating between two phases on a mixed rhythm
  // is evidence against subdivision, even when the strongest hits align.
  const bars=new Uint32Array(n)
  for(const t of downbeats){
    const j=nearest(grid,t),k=nearest(times,t)
    if(Math.abs(t-grid[j])<=.07&&Math.abs(t-times[k])<.001)bars[j%n]++
  }
  if(Math.max(...bars)<.75*downbeats.length)return 1
  return n
}

function pulseFromTimes(times:number[],strengths:number[],duration:number):Pulse{
  const tempo=times.map((time,i)=>{
    const gaps:number[]=[]
    for(let j=Math.max(0,i-5);j<Math.min(times.length-1,i+5);j++)gaps.push(times[j+1]-times[j])
    const m=percentile(gaps,.5)
    const rate=mean(gaps.filter(d=>d>.62*m&&d<1.46*m))||m
    return {time,bpm:clamp(60/rate,38,276),confidence:strengths[i]}
  })
  const value=percentile(tempo.filter(e=>e.confidence>.19).map(e=>e.bpm),.5)||120
  const bpm=Math.abs(value-Math.round(value))<.32?Math.round(value):Math.round(value*10)/10
  const step=60/tempo.at(-1)!.bpm
  const stop=duration+18*step
  while(times.at(-1)!<stop)times.push(times.at(-1)!+step)
  return {beats:Float32Array.from(times),tempo,bpm,pulseConfidence:mean(strengths)}
}
export type Path='spectral'|'fusion'|'neural'

/** Grid choice uses pulse strength, continuity, frequency-domain evidence
 * and confidence in recurring groups. It never uses genre or track identity. */
export function choosePulse(f:Features,p:Pulse,e?:Evidence) {
  const spectral={pulse:p,path:'spectral' as Path,quality:0,agreement:0,guide:undefined as Decoded|undefined}
  if(!e||f.duration<2.8)return spectral
  const guide=decodeEvidence(e)
  const {times,cycle,quality,coverage}=guide
  if(times.length<5||quality<.27||!times.every(Number.isFinite))return spectral
  const acoustic=p.beats.subarray(0,p.tempo.length)
  const hits=mean(times.map(t=>+(Math.abs(acoustic[nearest(acoustic,t)]-t)<.074)))
  const agreement=2*hits*times.length/(times.length+acoustic.length)
  const result={...spectral,quality,agreement,guide}
  const rate=60/guide.interval
  // Prefer a coherent, well-covered neural grid when percussion is faint
  // and a sustained bass note has masked multiple smaller pulses.
  const strong=quality>.67&&coverage>.74&&rate>=46&&rate<=254
  const rateRatio=Math.abs(Math.log(rate/p.bpm))
  const attacks=(stamps:Float32Array)=>mean(stamps.map(t=>peak(f.onset,t,.034,.044)+.55*peak(f.flux,t,.025,.048)))
  // A confident network can mark the offbeat throughout a syncopated
  // passage. Reject that phase if a comparable clock has stronger attacks.
  const contested=rateRatio<.12&&agreement<.53&&attacks(acoustic)>1.21*attacks(times)
  if(contested&&p.pulseConfidence>.16)return result
  const unreliable=p.pulseConfidence<.30||p.pulseConfidence<.47&&!!cycle&&cycle.score>.88
  const nested=strong?subdivision(p,guide,e):1
  if(strong&&(nested>1||unreliable&&(agreement<.75||p.pulseConfidence<.19))){
    const selected:number[]=[],confidence:number[]=[]
    for(let i=0;i<times.length;i++){
      const t=times[i]
      if(t>=f.duration)break
      const prev=selected.at(-1)
      if(prev!==undefined){
        const missing=Math.round((t-prev)/guide.interval)
        if(missing>=2&&Math.abs((t-prev)/guide.interval-missing)<.22&&missing<=5){
          for(let j=1;j<missing;j++){
            const mid=lerp(prev,t,j/missing)
            const a=acoustic[nearest(acoustic,mid)]
            if(Math.abs(mid-a)<.05&&peak(f.onset,a)>.25){selected.push(a);confidence.push(.32)}
          }
        }
      }
      selected.push(t)
      confidence.push(localProbability(e.beat,t,1)*(.46+.54*quality))
    }
    if(selected.length>=5){
      const pulse=pulseFromTimes(selected,confidence,f.duration)
      return {...result,pulse,path:'neural' as Path}
    }
  }
  if(agreement<.53)return result
  // When the two estimators agree about the pulse level, bias uncertain
  // local maxima toward each other. Preserve individually expressive timing.
  const beats=p.beats.slice()
  const tempo=p.tempo.map((tp,i)=>{
    const t=tp.time,j=nearest(times,t)
    const delta=times[j]-t
    if(Math.abs(delta)>Math.min(.086,13/tp.bpm))return tp
    const weight=quality*(.15+.53*(1-tp.confidence))
    const time=t+weight*delta
    beats[i]=time
    return {...tp,time,confidence:lerp(tp.confidence,localProbability(e.beat,times[j]),.23*quality)}
  })
  return {...result,pulse:{...p,beats,tempo,pulseConfidence:mean(tempo.map(x=>x.confidence))},path:'fusion' as Path}
}
