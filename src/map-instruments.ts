/** A sparse, portable index of the audible parts in the actual chart.
 * Export the interpreted events and their source indices, never the
 * per-frame model inputs, voice tracks or inferred identity of a player. */
import { clamp } from './math.ts'
import type { Layers } from './music/layers.ts'
import { instruments, type Instrument, type Lane } from './music/parts.ts'
import type { Footprint } from './music/transients.ts'

const percussion={impact:'kick',strike:'snare',tick:'cymbals'} as const satisfies Record<Footprint,Instrument>
type Status='detected'|'tentative'
type Detection={
  instrument:Instrument
  status:Status
  start:number
  peak:number
  end:number
  confidence:number
  onset:number
  sustain:number
  prominence:number
  source:'parts'|'transients'
  origin:number
}
type Span=Pick<Detection,'start'|'peak'|'end'>
type Totals=Record<Status,number>&{available:boolean}
type Evidence=Pick<Layers,'parts'|'transients'|'hz'|'detail'>

function held(lane:Lane,from:number,end:number,hz:number){
  const n=lane.sustain.length
  if(!n)return 0
  const a=clamp(Math.round(from*hz),0,n-1)
  const b=clamp(Math.ceil(end*hz),a+1,n)
  let sum=0
  for(let i=a;i<b;i++)sum+=lane.sustain[i]
  return +(sum/((b-a)*255)).toFixed(5)
}

export function instrumentReport({parts,transients,hz,detail}:Evidence,duration:number){
  const byName=new Map(parts.lanes.map(lane=>[lane.instrument,lane]))
  const drums=new Set<Instrument>(Object.values(percussion))
  const summary=Object.fromEntries(instruments.map(name=>[name,{
    available:drums.has(name)||parts.profile==='temporal',
    detected:0,tentative:0
  }])) as Record<Instrument,Totals>
  const events:Detection[]=[]
  function add(instrument:Instrument,status:Status,source:Detection['source'],origin:number,
               span:Span,confidence:number,onset:number,prominence:number){
    const {peak}=span
    if(peak<0||peak>=duration)return
    const start=clamp(span.start,0,peak),end=clamp(span.end,peak,duration)
    const lane=byName.get(instrument)!
    const sustain=held(lane,source==='parts'?start:peak,end,hz)
    summary[instrument][status]++
    events.push({instrument,status,start,peak,end,confidence,onset,sustain,prominence,source,origin})
  }
  for(const [i,t] of transients.entries()){
    add(percussion[t.kind],'detected','transients',i,t,t.evidence,t.strength,t.strength*t.evidence)
  }
  if(parts.profile==='temporal')for(const [i,p] of parts.entries.entries()){
    const status=p.confirmed&&p.instrument!=='vocals'?'detected':'tentative'
    add(p.instrument,status,'parts',i,p,p.support,p.attack,p.strength)
  }
  events.sort((a,b)=>a.peak-b.peak)
  return {version:1,profile:parts.profile,drums:detail,summary,events,
    units:'Seconds from the first retained sample. Peak is the attack time. End is exclusive. Events may overlap.',
    scores:'0 to 1. Confidence is detector support. Onset is attack strength. Sustain averages the 25 Hz lane. Prominence estimates foreground strength.',
    interpretation:'Detected events passed their instrument checks. Tentative events remain uncertain. Vocal evidence is experimental. Unavailable means the detector did not run.',
    links:'Match source and origin to analysis.listening.events. Only selected evidence is used for wave planning.'}
}
