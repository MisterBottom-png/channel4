import type { Ride } from '../physics.ts'
import { clamp, lerp, smooth } from '../math.ts'
import { LIFT_EARLY, LIFT_LATE } from '../scoring.ts'

/** One clock for the water, the crest icon and the instruction by the controls.
 * A release needs a charged board. Crossing the peak on its own means nothing. */
export function crestCue(r:Ride) {
  const peak=r.nextLift
  if(!peak||r.lifting)return
  const left=peak.time-r.time
  if(left>peak.time-peak.from+.98||left< -LIFT_LATE)return
  const span=Math.min(peak.time-peak.from,3.8)
  const jumped=!r.grounded&&r.lastJump>peak.from
  const phase=r.primed?'ready':jumped?'early':r.liftReady&&left<=LIFT_EARLY?'release':'hold'
  const fill=phase==='release'||phase==='ready'?1:clamp(1-left/span)
  const strength=smooth(-.98,.19,r.time-peak.from)
  const charge=r.primed?1:r.liftReady?1-smooth(LIFT_EARLY,LIFT_EARLY+.23,left):0
  return {peak,phase,fill,strength,charge,prompt:left<=span}
}

/** Coordinates are CSS pixels. Rise above the board before it reaches
 * the marker. Never shrink it or send a stem through the rider's head. */
export function placeBeacon(width:number,height:number,crestX:number,crestY:number,
                            headX:number,headY:number,unit:number) {
  const radius=clamp(height*.026,16.5,26)
  const gap=Math.abs(crestX-headX)
  const margin=radius+1.9*unit
  const close=1-smooth(margin,margin+3.1*unit,gap)
  const top=(width<=height?Math.min(171,height*.32):Math.min(88,height*.21))+radius
  const clear=headY-1.42*unit-radius-6
  const rest=crestY-2.1*radius
  const y=Math.max(top,lerp(rest,Math.min(rest,clear),close))
  // On very short screens give the helmet room beside the score panel.
  const shift=smooth(0,6,top-clear)
  const x=clamp(lerp(crestX,Math.max(crestX,headX+margin),shift),radius+4,width-radius-4)
  const alpha=1-smooth(width-radius,width+radius,crestX)
  const stem=smooth(margin,margin+3.1*unit,Math.min(gap,Math.abs(x-headX)))*
    smooth(1.3,1.9,(crestY-y)/radius)
  return {x,y,radius,alpha,stem}
}
