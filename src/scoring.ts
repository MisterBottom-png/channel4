import type { Rhythm } from './analysis.ts'
import type { BoostGrade } from './physics.ts'
import { clamp, smooth } from './math.ts'

/** One wallet, in whole points. HUD, results, replay and the observer read
 * the same awards. A score can always be reconstructed by summing events. */
export const MAX_MULTIPLIER=6
export const BEST_KEY='best.v4.'
export const multiplierFor=(chain:number)=>Math.min(MAX_MULTIPLIER,1+Math.floor(chain/3))
export const boostValue={perfect:215,great:145,good:80,flow:145} satisfies Record<BoostGrade,number>
export const emptyScore=()=>({landings:0,releases:0,speed:0,rhythm:0,takeoff:0,airtime:0,return:0})
export type ScoreCard=ReturnType<typeof emptyScore>

export const LIFT_EARLY=.24
export const LIFT_LATE=.21
export function accuracy(delta:number,window:number){
  return 1-smooth(.036,window,Math.abs(delta))
}

/** The valley is a physical target. On a confident beat a simultaneous
 * accent is worth extra. Through a cadenza, use the actual gesture. */
export function releaseValue(seconds:number,b:Rhythm){
  const center=accuracy(seconds,.34)
  const timing=b.mode==='beat'?accuracy(b.distance,Math.min(.135,b.period*.22)):center
  return {center,release:Math.round(170*center),rhythm:Math.round(95*timing*center)}
}

export function landingValue(perfect:boolean,quality:number,carry:number){
  return {line:(perfect?225:135)+Math.round(55*clamp(quality)),speed:Math.round(110*clamp(carry))}
}

// Takeoff by itself covers the best ordinary face it replaces. Count it
// as one link, so taking the high line never delays the next multiplier.
export const takeoffValue=(quality:number)=>705+Math.round(245*quality)
export const airValue=(seconds:number)=>Math.floor(seconds*10+1e-6)*14
export const returnValue=(perfect:boolean)=>perfect?405:265
