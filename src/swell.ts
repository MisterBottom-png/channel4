import { lerp } from './math.ts'

/** In the frame of the incoming tide the musical timeline stays continuous.
 * A fixed rock, however, sees the crests travel by at *least* this fast (see Tide). */
export const CURRENT = 4.65
const PEAK_RUN = 1.53
const HOLLOW_RUN = .91
const PEAK_RISE = 1.06
const HOLLOW_RISE = .52
export const RUN_MARGIN = PEAK_RUN + HOLLOW_RUN
export const RISE_MARGIN = PEAK_RISE + HOLLOW_RISE

export interface Knot {
  readonly x0:number
  readonly y0:number
  readonly at:number
  readonly phase:number
  readonly rate:number
  readonly crest:boolean
  sampled:number
  x:number
  y:number
  vx:number
  vy:number
}
export function knot(x:number,y:number,at:number,phase:number,rate:number,crest:boolean):Knot{
  return {x0:x,y0:y,at,phase,rate,crest,sampled:-Infinity,x,y,vx:0,vy:0}
}

/** Adjacent faces share one moving extremum. Each crest accelerates and
 * overtakes the trough ahead as it rises, then subsides behind the rider.
 * Its horizontal shift is exactly zero at the scheduled musical accent. */
export function move(n:Knot,t:number){
  if(n.sampled===t)return n
  const p=n.rate*(t-n.at)
  const a=n.crest?PEAK_RUN:HOLLOW_RUN
  const h=n.crest?PEAK_RISE:HOLLOW_RISE
  const forward=n.crest?p:p+n.phase
  const swell=n.crest?p+.32*Math.sin(n.phase):p+n.phase+1.6
  const secondary=1.78*p+n.phase
  n.x=n.x0+a*Math.sin(forward)
  n.vx=a*n.rate*Math.cos(forward)
  n.y=n.y0+h*lerp(Math.cos(swell),Math.sin(secondary),.37)
  n.vy=h*n.rate*lerp(-Math.sin(swell),1.78*Math.cos(secondary),.37)
  n.sampled=t
  return n
}
