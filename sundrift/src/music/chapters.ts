/** Coarse sections above the recurring figures and the ride's physical
 * passages. A cycle through the same harmony may still be part of one solo.
 * Keep the original transient, downbeat, passage and physical launch times. */
import { clamp, smooth } from '../math.ts'
import { BANDS, SPECTRA_PER_SECOND } from '../spectrum.ts'
import { blocks, harmonicSimilarity, harmonyBlocks } from './blocks.ts'
import { average, blur, indexAt, peak, percentile } from './curves.ts'
import { local, portion, type Changes } from './changes.ts'
import type { Cycle } from './cycles.ts'
import type { Features } from './features.ts'
import type { Layers } from './layers.ts'
import type { Performance } from './performance.ts'
import type { Passage } from './structure.ts'
import { run,stage } from './pass.ts'
import { repriseSteps, type Reprises } from './reprise-profile.ts'
import { patternSteps } from './pattern-change.ts'

interface Point {time:number;support:number}
type Material=Pick<Features,'duration'|'chroma'|'energy'|'centroid'|'roughness'|'spectrum'|'onset'>
type View={changes:Changes;cycles:Cycle[];proposals:Point[];performance?:Performance;reprise?:Reprises}
export type Signal='harmony'|'rhythm'|'texture'|'line'|'parts'
export type CueOrigin='passage'|'form'|'handover'|'change'|'block'|'reprise'|'pattern'
export type Why='launch'|'change'|'repeat'|'level'|'nearby'|'weak'|'edge'
export interface Breakpoint {
  time:number
  source:CueOrigin
  support:number
  evidence:number
  contrast:number
  novelty:number
  handover:number
  agreement:number
  continuity:number
  reprise:number
  periodicity:number
  level:number
  breakStrength:number
  reason:Why
  accepted:boolean
}
export interface Chapters {
  candidates:Breakpoint[]
  starts:number[]
  blocks:number[]
}
export const signals:Signal[]=['harmony','rhythm','texture','line','parts']

/** Level-normalized band balance, rhythm, sustained melodic movement, and
 * the five nonvocal pitched parts plus three separate percussion tracks.
 * Voice probability intentionally has no vote. */
function changeVectors(f:Material,l:Layers,d:Changes,start:number,end:number){
  const count=BANDS.length
  const bands=new Float32Array(count)
  const from=Math.round(start*SPECTRA_PER_SECOND),to=Math.min(Math.round(end*SPECTRA_PER_SECOND),f.spectrum.length/count)
  let sum=0
  for(let i=from;i<to;i++)for(let j=0;j<count;j++){
    const v=f.spectrum[i*count+j]
    bands[j]+=v
    sum+=v
  }
  for(let j=0;j<count;j++)bands[j]/=Math.max(.0001,sum/count)
  const lane=(a:Uint8Array)=>{
    const from=Math.round(start*l.hz),to=Math.min(Math.round(end*l.hz),a.length)
    let sum=0
    for(let i=from;i<to;i++)sum+=a[i]
    return sum/(255*Math.max(1,to-from))
  }
  const tone=(a:Float32Array)=>portion(a,start,end,l.hz)
  const notes=l.parts.lanes
  return {
    texture:[...bands,1.8*average(f.centroid,start,end),1.2*average(f.roughness,start,end)],
    rhythm:[portion(d.density,start,end),tone(l.percussive),...notes.slice(6).map(x=>2.8*lane(x.prominence))],
    line:[tone(l.leadActivity.sustain),tone(l.bassActivity.sustain),tone(l.rival.presence),
        tone(l.tonal),tone(l.lead.direction),tone(l.leadLevel)],
    parts:notes.slice(0,5).map(x=>.44*lane(x.confidence)+.56*lane(x.prominence))
  }
}
function distance(a:number[],b:number[]){
  let sum=0
  for(let k=0;k<a.length;k++)sum+=(a[k]-b[k])**2
  return sum/a.length
}

/** Limit the confirmation radius to the current passage. A long unsupported
 * gap cannot transfer a metrical or an instrumental interpretation. */
export function* chapterSteps(f:Material,l:Layers,view:View,passages:Passage[],omit?:Signal|'cycles'|'blocks'|'labels'|'grid'|'reprise'|'pattern'|'level'|'edges'|'rest'){
  const {changes:d,proposals,performance}=view
  const rep=view.reprise??(yield* stage(repriseSteps(f),0,.12))
  const pattern=omit==='rhythm'||omit==='pattern'?new Float32Array(rep.turn.length):
    blur(yield* stage(patternSteps(l.highBand??f.onset),.12,.19),3)
  const units=omit==='grid'?Array.from({length:Math.ceil(f.duration)},(_,j)=>({start:j,end:Math.min(f.duration,j+1)})):d.pools
  const n=units.length
  const profile=harmonyBlocks(f.chroma,SPECTRA_PER_SECOND,units)
  const observed:ReturnType<typeof changeVectors>[]=[]
  for(let i=0;i<n;i++){
    if(i%128===0)yield .19+.14*i/n
    observed.push(changeVectors(f,l,d,units[i].start,units[i].end))
  }
  function similar(i:number,j:number){
    const a=observed[i],b=observed[j]
    let delta=0
    if(omit!=='harmony')delta+=.46*(1-harmonicSimilarity(profile,i,j))
    if(omit!=='texture')delta+=Math.min(.94,2.4*distance(a.texture,b.texture))
    if(omit!=='rhythm')delta+=Math.min(.71,3.8*distance(a.rhythm,b.rhythm))
    if(omit!=='line')delta+=Math.min(.60,1.6*distance(a.line,b.line))
    if(omit!=='parts')delta+=Math.min(.95,3.2*distance(a.parts,b.parts))
    return Math.exp(-1.5*delta)
  }
  const tree=blocks(n,similar)
  const indices=tree.segment(1.46,3)
  const cuts=omit==='blocks'?[]:indices.map(i=>units[i].start)
  const clocks=Float32Array.from(units,u=>u.start)
  yield .47
  const source:{time:number;kind:CueOrigin;value:number;lift:boolean}[]=[]
  const add=(time:number,kind:CueOrigin,value:number,lift=false)=>{
    if(time>0&&time<f.duration&&Number.isFinite(value))source.push({time,kind,value:clamp(value),lift})
  }
  for(const p of passages)add(p.start,'passage',p.novelty,p.launch)
  if(omit!=='labels')for(const q of proposals)add(q.time,'form',q.support)
  const handovers=omit==='parts'?[]:performance?.handovers??[]
  for(const h of handovers)if(h.strength>.34)add(h.time,'handover',h.strength)
  const novelty=d.novelty
  const floor=percentile(novelty,.54)
  const high=Math.max(.24,percentile(novelty,.925))
  const radius=7
  for(let i=1;i<novelty.length-1;i++){
    const v=novelty[i]
    if(v<high||v<novelty[i-1]||v<=novelty[i+1])continue
    let best=true
    for(let j=Math.max(0,i-radius);j<=Math.min(i+radius,novelty.length-1);j++)if(novelty[j]>v)best=false
    if(best)add(i/d.hz,'change',v)
  }
  for(const t of cuts)add(t,'block',local(novelty,t))
  const reappears=omit==='reprise'?new Float32Array(rep.turn.length):rep.turn
  function special(values:Float32Array,min:number,source:CueOrigin){
    for(let i=1;i<values.length-1;i++){
      const v=values[i]
      if(v<min||v<values[i-1]||v<=values[i+1])continue
      let higher=false
      for(let j=Math.max(0,i-5);j<=Math.min(i+5,values.length-1);j++)if(values[j]>v)higher=true
      if(higher)continue
      // Long rhythmic windows give a broad top. Avoid the directional
      // bias of taking the first or last such frame as the only cut.
      let center=i
      if(source==='pattern'){
        let weight=0,moment=0
        for(let j=Math.max(0,i-8);j<=Math.min(i+8,values.length-1);j++){
          const w=Math.max(0,values[j]-.58*v)
          weight+=w
          moment+=j*w
        }
        if(weight>0)center=moment/weight
      }
      add(center/rep.hz,source,v)
    }
  }
  const ridge=blur(reappears,1)
  special(ridge,.61,'reprise')
  special(pattern,.59,'pattern')
  function around(values:Float32Array,time:number,span=2){
    let high=0
    const i=Math.round(time*rep.hz)
    for(let j=Math.max(0,i-span);j<=Math.min(values.length-1,i+span);j++)high=Math.max(high,values[j])
    return high
  }
  source.sort((a,b)=>a.time-b.time)
  const likelihood=omit==='labels'?[]:proposals
  const order=Float32Array.from(likelihood,q=>q.time)
  const handTimes=Float32Array.from(handovers,x=>x.time)
  const blockTimes=Float32Array.from(cuts)
  const cycles=omit==='cycles'?[]:view.cycles.flatMap(c=>c.entries.map(e=>({time:e.start,support:c.support,consistency:c.consistency})))
  cycles.sort((a,b)=>a.time-b.time)
  const cycleTimes=Float32Array.from(cycles,q=>q.time)
  function nearby(times:Float32Array,t:number,span:number,values?:(i:number)=>number){
    if(!times.length)return 0
    const base=indexAt(times,t)
    let strength=0
    for(let j=Math.max(0,base-1);j<=Math.min(times.length-1,base+2);j++){
      const delta=Math.abs(times[j]-t)
      strength=Math.max(strength,(values?values(j):1)*(1-smooth(.09,span,delta)))
    }
    return strength
  }
  // Context should be audible. In the first and last neighborhood
  // a truncated estimate of orchestration can be dominated by a fade.
  // Never trim the references or suppress recorded physical launches.
  const earliest=Math.max(0,f.energy.findIndex(v=>v>.08)/100)
  let last=f.energy.length-1
  while(last>0&&f.energy[last]<=.08)last--
  const margin=omit==='edges'?2.50:.7*(4.90-.11)
  const left=omit==='edges'?0:earliest,right=omit==='edges'?f.duration:last/100
  const candidates:Breakpoint[]=[]
  for(const [k,q] of source.entries()){
    if(k%48===0)yield .47+.38*k/source.length
    const t=q.time
    const pre=changeVectors(f,l,d,Math.max(0,t-4.9),Math.max(0,t-.11))
    const post=changeVectors(f,l,d,Math.min(f.duration,t+.11),Math.min(f.duration,t+4.9))
    const spectral=omit==='texture'?0:smooth(.0018,.048,distance(pre.texture,post.texture))
    const rhythm=omit==='rhythm'?0:smooth(.002,.040,distance(pre.rhythm,post.rhythm))
    const voice=omit==='line'?0:smooth(.004,.068,distance(pre.line,post.line))
    const parts=omit==='parts'?0:smooth(.002,.046,distance(pre.parts,post.parts))
    const handover=nearby(handTimes,t,1.35,i=>handovers[i].strength*(handovers[i].supported?1:.64))
    const arrangement=clamp(.53*spectral+.39*rhythm+.35*voice+.49*parts)
    const repeats=nearby(cycleTimes,t,1.35,i=>Math.sqrt(cycles[i].support*cycles[i].consistency))
    const periodicity=smooth(.44,.80,local(pattern,t))
    const kept=omit==='reprise'?0:local(rep.steady,t)
    const reprise=smooth(.48,.91,.52*around(reappears,t,1)+.48*local(ridge,t))*(1-kept)
    const remaining=(1-reprise)*(1-periodicity)
    const continuity=Math.max(repeats*(1-arrangement),kept*(1-.48*arrangement))*(1-handover)*remaining
    const block=nearby(blockTimes,t,1.35)
    const at=indexAt(clocks,t+.32)
    const balance=omit==='blocks'?0:smooth(.019,.22,tree.novelty[at]??0)
    const agreement=.46*block+.54*balance
    const model=nearby(order,t,.86,i=>likelihood[i].support)
    const v=local(novelty,t),rise=local(d.arrival,t),gain=local(d.gain,t)
    const change=smooth(floor+.024,Math.max(floor+.076,high),v)
    const onset=peak(f.onset,t,.05,.06)
    const localTurn=clamp(.61*change+.26*rise+.16*onset)
    const evidence=.26*localTurn+.29*arrangement+.20*agreement+.14*model+.21*handover
    const level=omit==='level'?0:around(rep.level,t,5)
    const agreementBonus=.32*reprise+.24*periodicity
    let support=clamp(evidence+agreementBonus-.42*continuity-.26*gain)
    if(q.kind==='passage')support=clamp(support+.18+.11*q.value)
    if(q.kind==='form')support=clamp(support+.10*q.value)
    if(q.kind==='reprise')support=clamp(support+.11*reprise)
    if(q.kind==='pattern')support=Math.max(support,.78*q.value)
    if(q.lift)support=1
    const out=t-left<margin||right-t<margin
    const a=average(f.energy,t-1.08,t-.23),b=average(f.energy,t+.38,t+1.23)
    const breakStrength=omit==='rest'?0:(1-smooth(.012,.085,Math.min(a,b)))*smooth(.09,.24,Math.max(a,b))
    const reason:Why=level>.64&&periodicity<.35?'level':q.lift?'launch':out?'edge':
      gain>.62&&arrangement<.49?'level':continuity>.41?'repeat':support<.57?'weak':'change'
    candidates.push({time:t,source:q.kind,support,evidence,contrast:arrangement,novelty:localTurn,
      handover,agreement,continuity,reprise,periodicity,level,breakStrength,reason,accepted:reason==='launch'||reason==='change'})
  }
  yield .92
  // Only here do close hypotheses compete. The rejected ones remain
  // addressable from the inspector, including the original proposals.
  // An attack in the passage planner can arrive after the actual
  // structural change. Prefer the center of the contrast when well
  // supported, without moving the physical event or rewarding guesses.
  const rank=(p:Breakpoint)=>p.support+.33*p.breakStrength+.22*local(ridge,p.time)*p.reprise+
    .075*Number(p.source==='form'&&p.reprise>.46)+.085*Number(p.source==='reprise'&&p.reprise>.57)
  const sorted=candidates.filter(x=>x.accepted).sort((a,b)=>
    Number(b.reason==='launch')-Number(a.reason==='launch')||rank(b)-rank(a)||a.time-b.time)
  const taken=new Map<number,Breakpoint>()
  const bin=2.75
  for(const q of sorted){
    const bucket=Math.floor(q.time/bin)
    for(let j=bucket-3;j<=bucket+3;j++){
      const p=taken.get(j)
      if(!p||q.reason==='launch')continue
      const gap=Math.abs(q.time-p.time)
      const real=(x:Breakpoint)=>x.contrast>.67&&x.support>.74||x.reprise>.66&&x.contrast>.43&&x.support>.60
      const independent=real(q)&&real(p)
      if(gap<(independent?3:7.6)){
        q.accepted=false;q.reason='nearby'
        break
      }
    }
    if(q.accepted)taken.set(bucket,q)
  }
  const starts=[0,...candidates.filter(q=>q.accepted).map(q=>q.time)]
  return {candidates,starts,blocks:cuts} satisfies Chapters
}
export function chapters(...params:Parameters<typeof chapterSteps>){return run(chapterSteps(...params))}
