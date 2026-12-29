import { lockAt } from './music/timing.ts'
import type { Chart } from './analysis.ts'

export const DIRECT=.070
export const SHIFTED=.320
export type Target='attack'|'bar'|'phrase'|'section'|'arrival'|'release'|'lift'
export interface Link {
  type:Target
  time:number
  delta:number
  initial:number
  status:'aligned'|'shifted'|'unpaired'
  removed:boolean
}

/** How far a musical landmark is from a rideable crest, with sign. Relates
 * the intended course clock to the final one independent of the rider. */
export function alignment(c:Chart) {
  const plan=c.plan
  if(!plan?.audit)return []
  const audit=plan.audit
  const peaks=plan.peaks.filter(p=>p.start>=0&&p.start<=c.duration).map(p=>p.start)
  const result:Link[]=[]
  function delta(times:number[],t:number){
    let a=0,b=times.length
    while(b-a>1){
      const i=(a+b)>>1
      if(times[i]<=t)a=i
      else b=i
    }
    const before=times[a]-t
    if(b===times.length)return before
    const after=times[b]-t
    return -before<=after?before:after
  }
  function mark(type:Target,time:number,removed=false) {
    const d=delta(peaks,time)
    result.push({type,time,delta:d,initial:delta(audit.initial,time),removed,
      status:removed?'unpaired':Math.abs(d)<=DIRECT?'aligned':Math.abs(d)<=SHIFTED?'shifted':'unpaired'})
  }
  for(const t of c.downbeats)if(lockAt(c,t)>.14)mark('bar',t)
  for(const a of c.attacks??[])if(lockAt(c,a.time)<.86&&a.strength>.48)mark('attack',a.time)
  for(const phrase of c.phrases)if(phrase.start>0)mark('phrase',phrase.start)
  for(const cue of c.cues)mark(cue.kind,cue.time)
  for(const s of c.sections){
    if(s.start>0)mark('section',s.start)
    if(s.launch)mark('lift',s.start)
  }
  for(const t of audit.suppressed)mark('lift',t,true)
  return result.sort((a,b)=>a.time-b.time)
}
