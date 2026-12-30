/** A sparse account of what was heard. These timestamps remain unchanged
 * if a board cannot safely reach them. Evidence scores are independent of
 * timing precision and never enter a player's scoring window. */
import { clamp, smooth } from '../math.ts'
import { average, HZ, indexAt, peak, sample } from './curves.ts'
import type { Features } from './features.ts'
import type { Rest } from './entrances.ts'
import type { Layers } from './layers.ts'
import type { Narrative } from './narrative.ts'
import { local, portion } from './changes.ts'
import { lockAt, type Timing } from './timing.ts'
import type { Pulse } from './pulse.ts'
import type { structure } from './structure.ts'
import type { Footprint } from './transients.ts'
export const kinds=['arrival','release','break','return','bass','sustain','texture','attack','turn','phrase'] as const
export type MusicalKind=typeof kinds[number]
export type Meaning='impact'|'strike'|'tick'|'acoustic'|'entrance'|'sustain'|'gap'|'cadence'|'repetition'|'contrast'|'harmonic'|'phrase'
export interface MusicalEvent {
  id:number;type:MusicalKind;start:number;peak:number;end:number
  salience:number;reliability:number;uncertainty:number
  /** Untouched source record index in the indicated input lane. */
  source:'transients'|'bassActivity'|'leadActivity'|'rests'|'cues'|'links'|'proposals'|'phrases'|'sections'|'attacks'|'changes'|'cycles'|'parts'|'handovers'
  origin:number
  basis:Meaning;contrast:number;attack:number;timing:number
  /** A request for a large peak, still conditional on verification. */
  launch?:boolean
}
export type Story=Narrative&{events:MusicalEvent[]}

function anchor(p:Pulse,timing:Timing,t:number){
  const i=indexAt(p.beats,t)
  const a=p.tempo[i],b=p.tempo[i+1]
  const pt=b&&t-a.time>b.time-t?b:a
  if(!pt||Math.abs(t-pt.time)>.13)return 0
  return clamp(Math.min(lockAt(timing,t),lockAt(timing,pt.time))*pt.confidence*
    (1-smooth(.015,.13,Math.abs(t-pt.time))))
}
/** Retain simultaneous footprint classes in the source timeline. Not
 * every footprint or every onset is an actionable musical accent. */
export function* eventSteps(f:Features,p:Pulse,timing:Timing,rests:Rest[],layers:Layers,
  s:ReturnType<typeof structure>,story:Narrative){
  const events:MusicalEvent[]=[]
  const d=story.changes
  function mark(type:MusicalKind,source:MusicalEvent['source'],origin:number,basis:Meaning,
    start:number,t:number,end:number,salience:number,reliability:number,uncertainty:number,launch=false){
    if(t<0||t>=f.duration||!Number.isFinite(salience+reliability+uncertainty+t+start+end))return
    const attack=peak(f.onset,t,.024,.044),timingEvidence=anchor(p,timing,t)
    events.push({id:-1,type,source,origin,basis,start:clamp(start,0,t),peak:t,end:clamp(end,t,f.duration),
      salience:clamp(salience),reliability:clamp(reliability),uncertainty,
      attack,contrast:local(d.novelty,t),timing:timingEvidence,...(launch?{launch:true}:{})})
  }
  for(const [i,r] of rests.entries()){
    if(r.reason==='silence'&&r.start>0)
      mark('break','rests',i,'gap',r.start,r.start,r.end,.88,.94,.13)
  }
  for(const [i,x] of s.sections.entries()){
    const t=x.start
    if(t<=0)continue
    const contrast=local(d.novelty,t),g=local(d.gain,t)
    const impact=peak(f.onset,t),rise=local(d.arrival,t)
    const confidence=clamp(.17+.37*x.novelty+.27*contrast+.21*impact-.42*g)
    const energy=clamp(.35*x.novelty+.46*rise+.34*contrast)
    mark('texture','sections',i,'contrast',t-.42,t,Math.min(x.end,t+2.35),energy,confidence,.14+.21*(1-impact))
    if(x.launch)mark('arrival','sections',i,'entrance',t-.18,t,Math.min(x.end,t+1.6),
      Math.max(.80,energy),.53+.47*confidence,.037+.092*(1-impact),true)
  }
  for(const [i,x] of s.cues.entries()){
    const t=x.time,attack=peak(f.onset,t)
    if(s.sections.some(q=>q.launch&&x.kind==='arrival'&&Math.abs(q.start-t)<.04))continue
    const detail=local(x.kind==='arrival'?d.arrival:d.release,t)
    const repeat=local(d.gain,t)
    mark(x.kind,'cues',i,x.kind==='arrival'?'entrance':'cadence',x.prepare,t,t+1.2,
      .58*x.strength+.48*detail+.13*attack,.31+.36*x.strength+.30*detail+.13*attack-.4*repeat,.05+.18*(1-attack))
  }
  for(const [i,x] of s.phrases.entries()){
    if(x.start<.07)continue
    const end=s.phrases[i-1]?.cadence??0,confidence=x.harmonicConfidence??0
    mark('phrase','phrases',i,'phrase',x.start,x.start,x.end,
      .32+.33*end+.35*confidence+.23*local(d.novelty,x.start),
      .37+.38*Math.max(end,confidence)+.17*peak(f.onset,x.start),.23-.13*peak(f.onset,x.start))
  }
  for(const [i,cycle] of story.cycles.entries()){
    if(cycle.support<.54)continue
    for(const entry of cycle.entries){
      const t=entry.start
      if(lockAt(timing,t)<=.65)continue
      mark('phrase','cycles',i,'repetition',t-.18,t,Math.min(cycle.end,t+1.4),
        .34+.30*cycle.consistency+.30*entry.support+.15*entry.accent,
        .68*cycle.support+.32*cycle.consistency,.07+.11*(1-entry.support))
    }
  }
  for(const [i,x] of story.proposals.entries()){
    mark('turn','proposals',i,'harmonic',x.time-.35,x.time,x.time+.65,
      .55*x.support+.28*local(d.harmonic,x.time),x.support,.25)
  }
  for(const [i,l] of story.links.entries()){
    mark('return','links',i,'repetition',l.start,l.start,l.end,
      .36+.29*l.similarity+.32*l.support,l.support,.1+.20*(1-l.aligned)+.13*(1-l.similarity))
  }
  yield .27
  // Local trajectories outside established sections can still be heard
  // by the environment. Peak prominence prevents a flat plateau of cues.
  for(let i=3;i<d.novelty.length-3;i++){
    const v=d.novelty[i]
    if(v<.62||v<d.novelty[i-1]||v<=d.novelty[i+1])continue
    const t=i/d.hz
    if(v-portion(d.novelty,t-1.6,t+1.6)<.15)continue
    if(s.sections.some(x=>Math.abs(x.start-t)<1.17))continue
    mark('texture','changes',i,'contrast',t-.38,t,t+1.13,v,.3+.44*v,.32)
  }
  for(const isBass of [true,false]){
    const lane=isBass?layers.bassActivity:layers.leadActivity
    for(const [i,a] of lane.spans.entries()){
      const span=a.end-a.start,foot=peak(f.onset,a.attack,.056,.06)
      const energy=average(isBass?f.bass:f.energy,a.start,a.end)
      const entry=energy-average(isBass?f.bass:f.energy,a.start-.94,a.start-.11)
      const life=smooth(.38,2.1,span)
      if(span<(isBass?.42:.72)||a.support<.34)continue
      const value=clamp(.29*energy+.26*a.support+.26*life+.34*clamp(entry*2.7)+.12*foot)
      if(value<.39)continue
      mark(isBass?'bass':'sustain',isBass?'bassActivity':'leadActivity',i,isBass?'entrance':'sustain',a.start,a.attack,a.end,
        value,.61*a.support+.23*a.continuity+.16*energy,.066+.119*(1-foot))
      const decay=energy-average(isBass?f.bass:f.energy,a.end+.09,a.end+.86)
      if(decay>.18&&span>1.3)mark('release',isBass?'bassActivity':'leadActivity',i,'cadence',a.end-.28,a.end,a.end+.48,
        .42*value+.64*decay,a.support,.164)
    }
  }
  // Timbre can reinforce an observed attack. An instrument label by
  // itself is never authority for a new takeoff or timing position.
  for(const [i,e] of (layers.parts?.entries??[]).entries()){
    const span=e.end-e.start
    if(!e.confirmed||e.instrument==='vocals'||span<.60||e.support<.41)continue
    const sustained=smooth(.48,2.4,span)
    const power=clamp(.42*e.strength+.27*sustained+.31*e.support)
    mark(e.instrument==='bass'?'bass':'sustain','parts',i,'entrance',e.start,e.peak,e.end,
      power,e.support,.07+.22*(1-e.attack))
  }
  for(const [i,h] of (story.performance?.handovers??[]).entries()){
    if(h.strength<.26)continue
    const foot=peak(f.onset,h.time,.04,.05)
    mark('texture','handovers',i,'contrast',h.time-.28,h.time,h.time+.84,
      .50*h.strength+.28*local(d.novelty,h.time)+.25*foot,h.strength,h.supported?.12:.30)
  }
  yield .50
  // One representative of each local accent cluster per class. These
  // never replace the independent 26/40/70 ms transient footprints.
  const peaks:Partial<Record<Footprint,{i:number;score:number;time:number}>>={}
  function emit(kind:Footprint){
    const row=peaks[kind]
    if(!row)return
    const {start,peak:t,end,evidence,spread}=layers.transients[row.i]
    mark('attack','transients',row.i,kind,start,t,end,row.score,evidence,spread)
  }
  for(const [i,h] of layers.transients.entries()){
    if(i%512===0)yield .50+.30*i/layers.transients.length
    const weight=h.kind==='impact'?1:h.kind==='strike'?.91:.73
    const score=weight*(.5*h.strength+.2*peak(f.onset,h.peak)+.18*local(d.novelty,h.peak)+.16*h.evidence)
    if(score<.42||h.evidence<.62)continue
    const last=peaks[h.kind]
    if(last&&h.peak-last.time>=.38)emit(h.kind)
    else if(last&&score<=last.score)continue
    peaks[h.kind]={i,score,time:h.peak}
  }
  for(const k of ['impact','strike','tick'] as const)emit(k)
  // Flow-only note cues are acoustically observed. A hidden pulse must
  // never move one or promote it to a required on-grid action.
  for(const [i,a] of timing.attacks.entries()){
    if(lockAt(timing,a.time)>.53||a.strength<.33)continue
    const level=sample(f.loudness,a.time)
    mark('attack','attacks',i,'acoustic',a.time-1/HZ,a.time,a.time+.09,
      .72*a.strength+.29*level,.46+.50*a.strength,.035+.058*(1-a.strength))
  }
  yield .93
  events.sort((a,b)=>a.peak-b.peak||kinds.indexOf(a.type)-kinds.indexOf(b.type)||a.origin-b.origin)
  for(const [i,event] of events.entries())event.id=i
  return events
}
