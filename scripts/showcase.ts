import type { Ride } from '../src/physics.ts'
import { rhythm } from '../src/analysis.ts'

/** One shared demonstration policy for capture and independent replay.
 * Wait for clear musical attacks in free time or a beat in regular time. */
export function demonstration(r:Ride,t:number){
  if(t<.75||!r.boostReady(t)||t-r.lastBoost<1.88*r.course.timeline(r.time).span)return false
  const b=rhythm(r.chart,t)
  if(b.mode==='beat')return b.distance<=.012
  return r.chart.attacks.some(a=>a.strength>=.42&&Math.abs(t-a.time)<.009)
}
