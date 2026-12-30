/** Cut the *evidence* at unsupported intervals. A silent navigation tick
 * must never dilute a cycle on the other side of a rest. Samples are views
 * of the original descriptors, aligned to all three analysis hops. */
import { clamp, smooth } from '../math.ts'
import { BANDS } from '../spectrum.ts'
import type { Evidence } from './beat-model.ts'
import { context, type Context } from './context.ts'
import { HZ, indexAt, mean, percentile, peak } from './curves.ts'
import type { Features } from './features.ts'
import { measures, type Bar, type Measures, type Meter } from './measure.ts'
import { pulses, type Pulse, type TempoPoint } from './pulse.ts'
import { choosePulse } from './tracker.ts'
import { confidenceLane, gestures, timingSpans } from './timing.ts'

export interface Rest {start:number;end:number;reason:'silence'|'sustain'}
export type Choice=ReturnType<typeof choosePulse>

/** The RMS of a perfectly steady oscillator varies in 10 ms chunks.
 * A flat spectrum AND flat smoothed energy veto that spurious period. */
function stationary(f:Features){
  const n=f.energy.length
  if(n<180)return false
  let low=1,high=0,change=0,first=Infinity,last=-Infinity
  for(let i=40;i<n-30;i++){
    low=Math.min(low,f.energy[i]);high=Math.max(high,f.energy[i])
    first=Math.min(first,f.centroid[i]);last=Math.max(last,f.centroid[i])
    change+=f.flux[i]
  }
  return high>.08&&high-low<.035*high&&last-first<.0015&&change/(n-70)<.014
}

export function restsOf(f:Features,p:Pulse):Rest[]{
  if(stationary(f))return [{start:0,end:f.duration,reason:'sustain'}]
  const rests:Rest[]=[]
  const a=f.loudness
  for(let i=0;i<a.length;){
    if(a[i]>.014){i++;continue}
    const left=i
    while(i<a.length&&a[i]<=.014)i++
    if(i-left<112)continue
    const l=left/HZ,r=i/HZ
    const step=(t:number)=>60/p.tempo[Math.min(p.tempo.length-1,indexAt(p.beats,t))].bpm
    // Do not turn each interval of an exceptionally slow piece into a
    // new entrance. Inspect rate on the sounding sides, outside the hole.
    const expected=Math.max(step(Math.max(0,l-1)),step(Math.min(f.duration,r+1)))
    const edge=!left||i===a.length
    if(r-l<Math.max(edge?1.12:1.28,(edge?1.35:2.26)*expected)&&r-l<f.duration-.01)continue
    const start=left?Math.ceil((left+11)/4)*.04:0
    const end=i===a.length?f.duration:Math.floor((i-12)/4)*.04
    if(end>start)rests.push({start,end,reason:'silence'})
  }
  return rests
}

function excerpt(f:Features,a:number,b:number){
  const factors=HZ/25
  const part=<T extends ArrayBufferLike>(x:Float32Array<T>)=>x.subarray(a,b)
  return {...f,duration:Math.min(b/HZ,f.duration)-a/HZ,
    onset:part(f.onset),loudness:part(f.loudness),energy:part(f.energy),
    mids:part(f.mids),sparkle:part(f.sparkle),bass:part(f.bass),
    flux:part(f.flux),centroid:part(f.centroid),roughness:part(f.roughness),
    register:part(f.register),voicing:part(f.voicing),contour:part(f.contour),
    chroma:f.chroma.subarray(a/factors*12,Math.ceil(b/factors)*12),
    spectrum:f.spectrum.subarray(a/factors*BANDS.length,Math.ceil(b/factors)*BANDS.length)}
}
function describe(f:Features,raw:Pulse,choice:Choice,c:Context,e?:Evidence){
  const paired=choice.decisions.some(d=>d.reason==='faster notes'||d.reason==='acoustic pairs')
  const m=measures(f,choice.pulse,c,choice.meterEvidence,paired?raw:undefined)
  return {m,lane:confidenceLane(f,choice.pulse,e)}
}
function principal(bars:Bar[]):Meter|null{
  const groups=new Map<string,{sum:number;meter:Meter}>()
  for(const {meter:m,start,end} of bars){
    const id=m.numerator+'/'+m.denominator+'@'+m.pulses
    const v=groups.get(id)??{sum:0,meter:m}
    v.sum+=m.confidence*(end-start)
    groups.set(id,v)
  }
  return [...groups.values()].sort((a,b)=>b.sum-a.sum)[0]?.meter??null
}
function mergeIslands(f:Features,rests:Rest[],choice:Choice,e?:Evidence){
  const tempo:TempoPoint[]=[],bars:Bar[]=[],accent:number[]=[]
  const lane=new Float32Array(f.energy.length)
  const decisions:Choice['decisions']=[]
  const insert=(p:TempoPoint,strength:number)=>{
    if(tempo.length&&p.time-tempo.at(-1)!.time<.12)return
    tempo.push(p);accent.push(strength)
  }
  let begin=0
  for(const gap of [...rests,{start:f.duration,end:f.duration}]){
    const start=begin,end=gap.start
    begin=gap.end
    if(end-start<1.6)continue
    const a=Math.round(start*HZ),b=end===f.duration?f.energy.length:Math.round(end*HZ)
    const span=excerpt(f,a,b)
    const logits=e?{beat:e.beat.subarray(a/2,Math.ceil(b/2)),bar:e.bar.subarray(a/2,Math.ceil(b/2))}:undefined
    const raw=pulses(span),local=choosePulse(span,raw,logits)
    const {pulse:p}=local
    const {m,lane:q}=describe(span,raw,local,context(span),logits)
    for(const d of local.decisions)decisions.push({...d,start:d.start+start,end:d.end+start})
    // At a fresh entrance require support from successive attacks. A
    // lone impact between silences is still an expressive event.
    const hits=p.tempo.filter(t=>{
      const level=peak(span.loudness,t.time,.04,.09)
      // A decaying tail can stay audible past another latent beat.
      return level>.017&&(peak(span.onset,t.time,.049,.062)>.052||
        level>1.3*peak(span.loudness,t.time-.108,.03,.044))
    })
    if(hits.length<3||!p.pulseConfidence)continue
    const first=hits[0].time,last=hits.at(-1)!.time
    for(let i=0;i<q.length;i++){
      const t=i/HZ
      const left=!a&&first<60/hits[0].bpm?1:smooth(Math.max(0,first-.24),first+.035,t)
      const right=end===f.duration&&span.duration-last<60/hits.at(-1)!.bpm?1:1-smooth(last-.035,Math.min(span.duration,last+.24),t)
      lane[a+i]=q[i]*left*right
    }
    for(let j=0;j<p.tempo.length;j++){
      const t=p.tempo[j]
      if(t.time<first-.094||t.time>last+.094||t.time+start>=end)continue
      insert({...t,time:start+t.time},m.accent[j])
    }
    for(const bar of m.bars){
      if(bar.start<first-.094||bar.start>last+.094||bar.start+start>=end)continue
      bars.push({...bar,start:bar.start+start,end:Math.min(end,bar.end+start)})
    }
  }
  const asserted=tempo.slice()
  // Keep the legacy navigation array dense during long rests. Insertions
  // have no accent, no confidence and no influence on timing or scoring.
  // Stop before the edge of either ramp so no padding gets a blend vote.
  tempo.length=0
  const old=accent.splice(0)
  if(asserted.length){
    const fill=(end:number,tail=false)=>{
      const prev=tempo.at(-1),d=60/(prev?.bpm??asserted[0].bpm)
      const n=Math.max(1,Math.round((end-(prev?.time??0))/d))
      for(let j=prev?1:0;j<n;j++){
        const time=(prev?.time??0)+(end-(prev?.time??0))*j/n
        if(!lane[Math.round(time*HZ)])insert({time,bpm:60/d,confidence:0},0)
      }
      if(tail&&end-tempo.at(-1)!.time>2.2)insert({time:end-.03,bpm:60/d,confidence:0},0)
    }
    for(let k=0;k<asserted.length;k++){
      const t=asserted[k]
      if(t.time-(tempo.at(-1)?.time??0)>1.4*60/t.bpm)fill(t.time)
      insert(t,old[k])
    }
    fill(f.duration,true)
  }else{
    lane.fill(0)
    for(const t of choice.pulse.tempo)insert({...t,confidence:0},0)
  }
  const last=tempo.at(-1)!
  const beats=Float32Array.from([...tempo.map(t=>t.time),...Array.from({length:18},(_,j)=>last.time+(j+1)*60/last.bpm)])
  const bpm=percentile(asserted.map(t=>t.bpm),.5)
  const p:Pulse={beats,tempo,pulseConfidence:mean(asserted.map(t=>t.confidence)),
    bpm:bpm?Math.round(bpm*10)/10:choice.pulse.bpm}
  for(const bar of bars){
    const k=indexAt(beats,bar.start+.001)
    bar.beat=k+clamp((bar.start-beats[k])/(beats[k+1]-beats[k]))
  }
  const m:Measures={bars,downbeats:Float32Array.from(bars,b=>b.start),meter:principal(bars),
    accent:Float32Array.from([...accent,...new Array(18).fill(0)])}
  return {p,m,lane,decisions}
}

export function performanceGrid(f:Features,c:Context,raw:Pulse,choice:Choice,e?:Evidence){
  const rests=restsOf(f,choice.pulse)
  const {p,m,lane,decisions}=rests.length?mergeIslands(f,rests,choice,e):
    {p:choice.pulse,decisions:choice.decisions,...describe(f,raw,choice,c,e)}
  const motion=gestures(f)
  if(rests.length){
    let j=0
    motion.attacks=motion.attacks.filter(a=>{
      while(j<rests.length&&rests[j].end<=a.time)j++
      return !rests[j]||a.time<rests[j].start
    })
    for(const r of rests)for(let i=Math.round(r.start*HZ);i<Math.round(r.end*HZ);i++){
      motion.expression[i]*=1-smooth(0,.27,Math.min(i/HZ-r.start,r.end-i/HZ))
    }
  }
  const timing={beatWeight:lane,...motion,timing:timingSpans(lane,f.duration)}
  return {p,m,timing,rests,decisions}
}
