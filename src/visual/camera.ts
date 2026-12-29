import { clamp, smooth } from '../math.ts'

/** Angles in radians except the vertical FOV supplied to Three. Keep the
 * outermost ray on the forward-facing side of the water mesh, including
 * on ultra-wide displays. Every surface pass uses this exact lens. */
export function surfLens(ratio:number,turn:number,drift:number,flight:number,reduced:boolean) {
  const narrow=1-smooth(.59,1.3,ratio)
  const wide=smooth(1.95,3.8,ratio)
  const degrees=54+1.6*narrow-5.8*wide
  const tangent=Math.tan(degrees*Math.PI/360)
  const halfWidth=ratio*tangent
  const heading=(.517+.113*narrow)*Math.min(1,1.94/ratio)
  const shift=reduced?0:(turn+.045*drift)*(1-.55*narrow)
  const yaw=Math.min(heading+shift,Math.max(.035,1.295-Math.atan(halfWidth)))
  const pitch=.18-.012*narrow-(reduced?0:.065*flight)
  return {degrees,tangent,heading,yaw,pitch}
}

/** Pick the target on the lane, measured from the rider. Solving this
 * after the perspective divide keeps the board in the left third even
 * with a different viewing angle or on a portrait screen. */
export function frameLane(width:number,height:number,yaw:number,pitch:number,tangent:number,
                          lookAhead:number,cameraY:number){
  const k=2*tangent*width/height
  const ax=Math.cos(yaw),ay=Math.cos(pitch)*Math.sin(yaw)
  const offset=lookAhead*width/(ax+lookAhead*k*ay)
  const compensation=offset*Math.sin(yaw)*Math.tan(pitch)
  const y=cameraY-.76*compensation
  const extent=.5*width*(1+2*tangent*Math.sin(pitch)*clamp(y/height+.25,0,1))
  const left=offset-extent/(ax+.5*k*ay)
  const right=offset+extent/Math.max(.09,ax-.5*k*ay)
  return {offset,cameraY:y,left,right}
}
