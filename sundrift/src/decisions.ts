import type { Chart } from './analysis.ts'
import type { Plan } from './terrain.ts'
import type { MusicalEvent } from './music/events.ts'
import { genuineBeat, priority } from './arrange.ts'

/** One row per musical observation. A matching light or reference input is
 * context, never a second selection or proof of a player's accuracy. */
export interface RideDecision {
  event:number
  rank:number
  intended:number
  proposed:number|null
  action:'crest'|'launch'|'support'|'declined'|'expression'
  reason:'marked'|'anchor'|'route'|'shared'|'higher priority'|'spacing'|'finish'|
    'contrast'|'support'|'continuity'|'preflight'|'smoothing'
  planned:number|null
  passed:number|null
  /** Closest conflicting crest and its primary event ID, where there is one. */
  conflict?:number
  competitor?:number
  marker?:number
  /** Index of a related input in the reference run. */
  release?:number
  adjusted?:boolean
}
export interface Offer {
  time:number
  weight:number
  event:MusicalEvent
}

/** Use the actual submitted times, including coalesced attacks, rather than
 * awarding every observation close to a successful crossing. */
export function decisions(c:Chart,route:number[],lastPlayable:number,fast:number,
  offered:Map<number,Offer>,anchors:number[],weights:Map<number,number>){
  const events=c.listening?.story?.events
  if(!events?.length)return
  const kept=new Set(route.slice(1).filter(t=>t<c.duration))
  const reserved=new Set(anchors)
  const primary=new Map<number,RideDecision>()
  const rows:RideDecision[]=[]
  const direct=new Set(['sections','cues','phrases','attacks'])
  const byTime=new Map<number,RideDecision[]>()
  for(const event of events){
    const t=event.peak
    const bid=offered.get(event.id)
    const native=direct.has(event.source)||event.source==='cycles'&&reserved.has(t)
    const proposed=native&&weights.has(t)?t:bid?.time??null
    const rank=priority(event)
    const row:RideDecision={event:event.id,intended:t,rank,proposed,action:'expression',
      reason:event.type==='turn'?'contrast':'support',planned:null,passed:null}
    rows.push(row)
    if(t>lastPlayable){row.action='declined';row.reason='finish';continue}
    const clock=genuineBeat(c,t)
    if(clock&&Math.abs(t-clock.time)<=.07)row.marker=clock.time
    if(proposed===null&&!event.launch&&!native)continue
    const target=proposed??t
    if(!kept.has(target)){
      row.action='declined'
      row.reason='continuity'
      continue
    }
    const group=byTime.get(target)??[]
    const score=(event.launch?10:native?3:0)+rank
    const placed=primary.get(target)
    if(!placed||score>placed.rank)primary.set(target,{...row,rank:score})
    group.push(row)
    byTime.set(target,group)
    row.planned=target
    row.action=event.launch?'launch':'crest'
    row.reason=event.launch?'marked':reserved.has(target)?'anchor':'route'
  }
  for(const [t,group] of byTime){
    const id=primary.get(t)!.event
    for(const row of group)if(row.event!==id){
      row.action='support'
      row.reason='shared'
      row.competitor=id
    }
  }
  let ptr=0
  for(const row of rows){
    if(row.action!=='declined'||row.reason==='finish')continue
    // Original peaks are ordered. Offers can move slightly left or right.
    const t=row.proposed??row.intended
    while(ptr+1<route.length&&route[ptr+1]<=t)ptr++
    while(ptr>0&&route[ptr]>t)ptr--
    const right=route[ptr+1]
    const near=right<c.duration&&right-t<t-route[ptr]?right:route[ptr]
    if(Math.abs(near-t)>=fast-1e-8)continue
    row.conflict=near
    row.competitor=primary.get(near)?.event
    row.reason=near>0&&reserved.has(near)&&(weights.get(near)??0)>(weights.get(t)??0)
      ?'higher priority':'spacing'
  }
  return rows
}

/** The first solution and the accepted one can differ. Populate measured
 * values only after the final verification and optional valley fit. */
export function resolve(c:Chart,plan:Plan,first:Plan){
  const rows=plan.decisions,ref=plan.reference,audit=plan.audit
  if(!rows||!ref||!audit)return
  const initial=new Map(first.decisions?.map(v=>[v.event,v]))
  const passes=new Map(ref.passes.map(p=>[p.expected,p.time]))
  const guarded=new Set(plan.guards.map(a=>a.time))
  const events=c.listening?.story?.events??[]
  const rejected=new Set(audit.suppressed)
  let i=0
  const released=ref.releases??[]
  for(const [k,row] of rows.entries()){
    if(events[k]?.launch&&rejected.has(row.intended)){
      row.action='declined';row.reason='preflight';row.planned=null
    }else if(row.planned!=null){
      row.passed=passes.get(row.planned)??null
      if(guarded.has(row.planned))row.adjusted=true
    }else if(initial.get(row.event)?.planned!=null){
      row.action='declined'
      row.reason='smoothing'
    }
    while(i<released.length&&released[i].input<row.intended-.07)i++
    if(i<released.length&&Math.abs(released[i].input-row.intended)<=.07)row.release=i
  }
}
