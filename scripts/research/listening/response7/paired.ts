/** Conservative local re-detection. T6 decides which attacks can serve as
 * examples or maskers. Only the two upper voices have independent evidence
 * for adding missing hits. A predicted delay picks an original proposal. */
import {observations,decide} from './rival.ts'
import type {Signal} from './types.ts'
export function paired(signal:Signal){
   return decide(signal,observations(signal).iterative,'near').filter(x=>x.k!==0)
}
