/** No file names or recording identity. The pair is an in-memory object
 * destroyed on exit. Only deliberate downloads include the assignment. */
import type {RideReview} from '../../../src/ride-log.ts'
import type {Chart} from '../../../src/analysis.ts'
export const questions=[
  ['accent','Which ride matched the sounds you heard?'],
  ['anticipation','Where could you predict the next decision?'],
  ['pause','Which handled a pause or quieter passage better?'],
  ['refrain','Which made returning music easier to recognize?'],
  ['fairness','Which felt fairer on a repeat?']
] as const
export const sequence=['A','B','B','A'] as const
export type Label=typeof sequence[number]
export function assignments(r:number){
  return r<.5?{A:'control',B:'candidate'} as const:{A:'candidate',B:'control'} as const
}
export function density(c:Chart,end:number){
  const plan=c.plan!
  const holds=plan.reference!.holds.filter(h=>h.start<end)
  const launches=c.sections.filter(s=>s.launch&&s.start<end)
  return {presses:holds.length,launches:launches.length,minutes:end/60,perMinute:holds.length*60/end}
}
export function match(a:ReturnType<typeof density>,b:ReturnType<typeof density>){
  return Math.abs(a.presses-b.presses)<=Math.max(1,.2*(a.presses+b.presses)/2)&&
    Math.abs(a.launches-b.launches)<=Math.max(1,.25*(a.launches+b.launches)/2)
}
export function observeTrial(r:RideReview,seconds:number){
  const releases=(r.releases??[]).filter(s=>s.input<seconds)
  const offsets=releases.flatMap(x=>x.offset===null?[]:[Math.round(x.offset*1000)])
  const graded=releases.flatMap(x=>x.beatOffset===null?[]:[Math.round(1000*x.beatOffset)])
  const controls=r.holds.filter(h=>h.start<seconds)
  const marked=r.flights.filter(e=>e.peak<seconds)
  const boosts=r.boosts.filter(e=>e.time<seconds)
  return {seconds,presses:controls.length,
    releases:releases.length,paid:releases.filter(e=>e.points>0).length,
    unrated:releases.filter(x=>x.offset==null).length,geometryMs:offsets,clockMs:graded,
    early:offsets.filter(d=>d<0).length,late:offsets.filter(d=>d>0).length,
    scheduled:marked.length,skipped:marked.filter(f=>f.takeoffAt===null).length,
    boosts:boosts.length,offbeat:boosts.filter(e=>e.grade==='offbeat').length,
    score:r.totals.score,misses:r.totals.misses,streak:r.totals.bestChain,breakdown:r.totals.breakdown}
}
export type Attempt=ReturnType<typeof observeTrial>&{
  letter:Label;restarts:number;pauses:number;muted:boolean;unfair:number|null
}
function median(x:number[]){
  const a=x.map(Math.abs).sort((a,b)=>a-b)
  return a.length?(a[a.length>>1]+a[(a.length-1)>>1])/2:null
}
export function gain(rows:Attempt[],letter:Label){
  const trials=rows.filter(v=>v.letter===letter)
  if(trials.length!==2)throw Error('Each course needs two complete rides')
  const [a,b]=trials
  const before=median(a.geometryMs),after=median(b.geometryMs)
  return {first:a.score,replay:b.score,improvement:b.score-a.score,before,after,change:after===null||before===null?null:after-before,
    early:[a.early,b.early],late:[a.late,b.late],missedMarks:[a.skipped,b.skipped],
    unfair:[a.unfair,b.unfair]}
}
