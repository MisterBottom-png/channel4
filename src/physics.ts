import type { ReleaseListener } from './release.ts'
import { rhythm, type Chart, type Rhythm } from './analysis.ts'
import { Course, surfaceY } from './course.ts'
import { LIFT_EARLY, LIFT_LATE, accuracy, airValue, boostValue, emptyScore, landingValue,
  multiplierFor, releaseValue, returnValue, takeoffValue, type ScoreCard } from './scoring.ts'
import { MotionHistory } from './motion.ts'
import { clamp, damp, lerp, smooth } from './math.ts'

export const STEP = 1 / 120
// Calibrate hang time in seconds, independent of tempo or time signature.
const DIVE_PULL=2.24
const liftScale=(span:number)=>clamp(2.18/span,.46,1.26)
export { MAX_MULTIPLIER } from './scoring.ts'
export type BoostGrade='perfect'|'great'|'good'|'flow'
export type BoostVerdict=BoostGrade|'offbeat'|'charging'|'repeat'
// A 39% total window on a steady fast track, with independent inner
// grades. The cap keeps an extremely slow beat meaningful. During the
// return from free timing, narrow the outer window gradually.
export const hitWindow=(period:number,lock=1)=>
  lerp(period*.501,Math.min(.125,period*.195),smooth(.86,1,lock))
export function boostGrade(b:Pick<Rhythm,'mode'|'period'|'lock'|'distance'>):BoostGrade|'offbeat'{
  if(b.mode!=='beat')return 'flow'
  if(b.distance<=Math.min(.046,b.period*.072))return 'perfect'
  if(b.distance<=Math.min(.083,b.period*.134))return 'great'
  return b.distance<=hitWindow(b.period,b.lock)?'good':'offbeat'
}
export const boostTitle={perfect:'Perfect boost',great:'Great boost',good:'Good boost',flow:'Flow boost'}
export type Feedback = 'smooth' | 'perfect' | 'miss' | 'boost' | 'offbeat' | 'drop' | 'jump' | 'airtime'
export interface RideEvent {
  type: Feedback
  x: number
  y: number
  at: number
  points: number
  grade?:BoostGrade
  lift?:boolean
  precision?:number
  landingBonus?:number
  offset?:number
}

type Timeline=ReturnType<Course['timeline']>
/** The free part of a wave retains the board's momentum. Into each lip,
 * gradually wash out excess thrust and correct the accumulated *position*
 * error. Evaluate error at the beginning of the integration step. The old
 * constant position feedback settled at a permanent positive phase lead. */
function currentSpeed(x:number,vx:number,grid:Timeline){
  const {pace,remaining,elapsed,span}=grid
  const free=smooth(.03,Math.min(1.38,.42*span),remaining)*smooth(.02,.58,elapsed)
  const error=x-(grid.x-pace*STEP)
  const relative=(vx-pace)*free-error*lerp(8.7,1.05,free)
  return pace+clamp(relative,-.44*pace,.61*pace)
}

export class Ride {
  readonly chart: Chart
  readonly course: Course
  readonly history=new MotionHistory()
  time=0
  x=0
  y=0
  vx=0
  vy=0
  angle=0
  distance=0
  grounded=true
  diving=false
  pump=0
  air=0
  longestAir=0
  section=0
  score=0
  readonly breakdown=emptyScore()
  liftoffs=0
  liftLandings=0
  liftPoints=0
  liftPrecision=0
  lastLiftLand=-100
  lastLateLift=-100
  peakSpeed=0
  momentum=0
  private drive=0
  private surge=0
  private extraDistance=0
  private rollingCarry=0
  private segmentTime=0
  private opportunity=0
  private releaseAt=-100
  private armed=false
  private airAward=0
  private takeoffFactor=1
  private valley=0
  private releasePoints=0
  private timingPoints=0
  chain=0
  bestChain=0
  smoothLandings=0
  perfect=0
  misses=0
  boosts=0
  nextBoostBeat=0
  chargeBeats=1
  readyAt=0
  private chargedFrom=0
  boostVerdict:BoostVerdict='charging'
  lastBoost=-100
  lastTrick=-100
  lastDrop=-100
  lastLand=-100
  lastJump=-100
  lastMiss=-100
  lastSmooth=-100
  private lastDive=-100
  private holdStart=-100
  private lastAttempt=-100
  private groundSpeed=0
  private gScale=1
  private dropGravity=0
  private glideGravity=0
  private safeUntil=0
  private safeHeight=0
  private envelope=new Float64Array(1024)
  private face=-1
  private charge=0
  private targetArc=-1
  private dropSpan=0
  private liftHeld=false
  private settleLift=0
  private feather=0
  private pressure=0
  private replan=false
  private currentV=0
  private diveLatch=false
  private impulse=0
  private forced=false
  readonly events:RideEvent[]=[]

  constructor(chart:Chart) {
    this.chart=chart
    this.course=new Course(chart)
    this.course.setTime(0)
    this.y=this.course.at(0).y
    this.vx=this.groundSpeed=this.course.timeline(0).pace
    this.currentV=this.vx
    this.gScale=liftScale(this.course.timeline(0).span)
    this.history.record(this)
  }

  /** Nautical chart coordinates keep each crest on the audio clock.
   * The current carries the whole breaking wave faster as the rider pumps.
   * Integrate that gain every tick, including across the next crest. */
  get routeX(){ return this.x+this.course.tide.displacement(this.time) }
  get stretch(){return 1+.43*this.momentum}
  get waveScale(){return 1+.215*this.momentum}
  get worldX(){return this.routeX+this.extraDistance}
  get worldSpeed(){return (this.currentV+this.course.tide.speed(this.time))*this.stretch+this.surge}
  get multiplier(){return multiplierFor(this.chain)}
  get lifting(){return this.targetArc>=0}
  get primed(){return this.armed}
  get nextLift(){return this.course.lifts[this.opportunity]}
  get liftReady(){
    return this.grounded&&this.diving&&this.pump>.095&&this.time-this.holdStart>=.16
  }
  /** Shared test/replay controller. It only supplies the ordinary dive bit.
   * Keep the charge up the gold ramp and let go at the marked crest. */
  referenceDive(apex=0){
    if(!this.grounded)return this.vy<apex
    const peak=this.nextLift
    if(peak&&this.time>=peak.from&&this.time<=peak.time+LIFT_LATE)
      return this.time+1/60<peak.time
    return this.course.at(this.x).slope<0
  }
  get contacts() { return this.smoothLandings+this.misses }
  get trickTime() { return this.time-this.lastTrick }
  get height() { return this.y-this.course.at(this.x).y }

  private notify(type:Feedback,points=0,grade?:BoostGrade,info:Partial<RideEvent>={}) {
    this.events.push({type,x:this.x,y:this.y,at:this.time,points,grade,...info})
  }
  private points(key:keyof ScoreCard,value:number) {
    const amount=Math.round(value)
    this.score+=amount
    this.breakdown[key]+=amount
    return amount
  }
  private link(){
    this.chain++
    this.bestChain=Math.max(this.bestChain,this.chain)
  }
  private accelerate(gain:number){
    this.drive=clamp(this.drive+gain*(1-.45*this.drive))
  }
  private travel(dt:number,pace:number) {
    // Surface drag eats stored speed on a pinned uphill. The gold ramp
    // and its flight are protected so holding for the marker costs nothing.
    const q=this.nextLift
    const ramp=q&&this.time>=q.from&&this.time<q.time+LIFT_LATE
    const uphill=this.grounded&&this.diving&&!ramp&&this.vy>1.3
    if(!this.lifting)this.drive*=Math.exp(-dt*(uphill?.78:.098))
    this.momentum=damp(this.momentum,this.drive,.91,dt)
    // Transient jets carry the water past the board immediately, even
    // when the rider has already built up maximum sustained momentum.
    this.surge=damp(this.surge,0,1.56,dt)
    this.extraDistance+=dt*((this.stretch-1)*(this.currentV+this.course.tide.speed(this.time))+this.surge)
    this.distance=this.worldX
    this.peakSpeed=Math.max(this.peakSpeed,this.worldSpeed)
    // Reward sustained speed relative to this passage, never raw BPM.
    this.rollingCarry+=dt*this.momentum*clamp(this.currentV/pace,.5,1.3)
    this.segmentTime+=dt
  }

  boostReady(at=this.time){return at+1e-6>=this.readyAt}
  boostFill(at=this.time){
    return this.boostReady(at)?1:clamp((at-this.chargedFrom)/Math.max(.001,this.readyAt-this.chargedFrom))
  }
  /** Use the sync-adjusted audio clock for both the tap and charge.
   * In free timing a charged press succeeds anywhere on the wave. */
  boost(at=this.time) {
    if(!this.boostReady(at)){this.boostVerdict='charging';return false}
    if(at-this.lastAttempt<.075){this.boostVerdict='repeat';return false}
    this.lastAttempt=at
    const b=rhythm(this.chart,at)
    const grade=boostGrade(b)
    this.boostVerdict=grade
    if(grade==='offbeat'){
      this.notify('offbeat')
      return false
    }
    this.boosts++
    const next=this.course.chargeFrom(at,b.nearest)
    this.chargeBeats=next.blend>0?next.count:0
    this.nextBoostBeat=next.blend>0?next.beat:0
    this.chargedFrom=at
    const early=next.blend*hitWindow(rhythm(this.chart,next.time).period)
    this.readyAt=Math.max(at+.25,next.time-early)
    this.lastBoost=this.time
    this.impulse=1
    // A horizontal kick preserves the player's landing line. A boost from the
    // surface (or late in a flight) banks the aerial trick for the next ascent.
    if(this.grounded) {
      this.groundSpeed=Math.min(25,this.groundSpeed+5.8)
      this.pump=Math.max(this.pump,.64)
    } else {
      this.vx=Math.min(25,this.vx+4.4)
      if(this.targetArc>=0||this.face>=0)this.replan=true
      this.forced=true
      if(this.vy>5.9*this.gScale && this.air<.42 && this.trickTime>.9) {
        this.lastTrick=this.time
        this.vy+=1.3
      }
    }
    this.surge=Math.min(9,this.surge+5.25)
    this.accelerate(.19)
    this.notify('boost',this.points('rhythm',boostValue[grade]*this.multiplier),grade)
    return true
  }
  private fly(vy:number,vx:number) {
    if (this.grounded) this.air=0
    this.grounded=false
    this.pump=0
    this.lastJump=this.time
    // Trick clearance follows expected flight time. Absolute velocity
    // alone would suppress spins on the long, low-gravity swells.
    if(this.lastBoost>this.lastTrick && this.time-this.lastBoost<this.course.timeline(this.time).span && vy>9.9*this.gScale) {
      this.lastTrick=this.time
    }
    this.vx=vx
    this.vy=clamp(vy,-33,21)
  }
  /** Integrate the same horizontal current used at runtime up to the
   * moving downhill face. This forecast does not touch the clock, the
   * player's input state or the vertical trajectory. */
  private intercept(index:number,progress:number,vx:number,impulse:number,gravity=0,probe=false){
    const target=this.course.arcs[index]
    let t=this.time-STEP,x=this.x
    const cap=Math.ceil((target.end-t+.4)/STEP)
    let aim=this.course.forecast(index,progress,target.start),clearance=0
    for(let i=1;i<=cap;i++){
      t+=STEP
      const grid=this.course.timeline(t)
      impulse=damp(impulse,0,1.84,STEP)
      vx=damp(vx,grid.pace*(1.015+.25*impulse),.66,STEP)
      x+=currentSpeed(x,vx,grid)*STEP
      if(gravity>0&&x<target.x){
        // A steep, growing face can catch the board from underneath even
        // after a valid release. Predict the minimum speed needed to clear
        // its uphill arc under gravity, not just its instantaneous tangent.
        const arc=this.course.arc(index-1,t)
        const phase=clamp((x-arc.x)/arc.dx)
        const y=surfaceY(arc,phase)
        const dt=i*STEP
        clearance=Math.max(clearance,(y-this.y+Math.min(.13,dt*.57))/dt+.5*gravity*(dt+STEP))
      }
      if(probe){
        const edge=this.course.arc(index,t)
        const arc=x<edge.x?this.course.arc(index-1,t):edge
        const phase=clamp((x-arc.x)/arc.dx)
        this.envelope[i]=surfaceY(arc,phase)
      }
      if(x<target.x-1.6)continue
      aim=this.course.forecast(index,progress,t)
      if(x>=aim.x)return {duration:i*STEP,y:aim.y,clearance}
    }
    return {duration:Math.max(STEP,cap*STEP),y:aim.y,clearance}
  }

  private drop(index:number,offset:number) {
    this.impulse=1.35
    this.lastDrop=this.time
    const grid=this.course.timeline(this.course.arcs[index].start)
    // Only a musical lift spans another crest. Give a released board room
    // to glide down the following face. A dive lands higher on this face.
    this.face=-1
    this.targetArc=index+2
    const vx=Math.min(22,Math.max(grid.pace*1.12,this.vx+2.6))
    this.liftHeld=false
    this.settleLift=0
    const aim=this.intercept(this.targetArc,.61,vx,this.impulse)
    this.dropSpan=aim.duration
    const vy=clamp(52/aim.duration,11.9,19.5)
    this.fly(vy,vx)
    this.air=0
    this.feather=0
    this.pressure=0
    this.replan=false
    this.dropGravity=this.gravityFor(aim)
    this.liftoffs++
    this.link()
    this.diveLatch=true
    this.takeoffFactor=this.multiplier
    this.liftPrecision=accuracy(offset,offset<0?LIFT_EARLY:LIFT_LATE)
    this.liftPoints=this.points('takeoff',takeoffValue(this.liftPrecision)*this.takeoffFactor)
    this.airAward=0
    this.surge=8.5
    this.accelerate(.45+.22*this.liftPrecision)
    this.notify('drop',this.liftPoints,undefined,{lift:true,precision:this.liftPrecision,offset})
  }
  private checkRelease(dive:boolean){
    const peak=this.nextLift
    const release=this.diving&&!dive
    if(peak){
      const offset=this.time-peak.time
      if(release&&this.liftReady&&offset>=-LIFT_EARLY&&offset<=LIFT_LATE){
        this.armed=true
        this.releaseAt=this.time
      }
      if(this.armed&&offset>=0){
        this.drop(peak.arc,this.releaseAt-peak.time)
        this.armed=false
        this.opportunity++
      }else if(offset>LIFT_LATE){
        // A rider still holding through the end of the gold window
        // should see why the wave passed. A spectator needs no warning.
        if(this.liftReady)this.lastLateLift=this.time
        this.opportunity++
      }
    }
    if(release&&this.grounded&&!this.armed){
      // A new release replaces the previous one. Tapping the same slope
      // cannot bank multiple awards. Cash out only at a clean contact.
      const here=this.course.at(this.x),a=here.arc
      const down=a.dy<0
      const dx=this.x-a.x-(down?a.dx:0)
      const water=down?a.vx1:a.vx0
      const relative=this.currentV-water
      const dt=dx/Math.max(3,relative)
      const music=rhythm(this.chart,this.time)
      const q=releaseValue(dt,music)
      const charge=smooth(.08,.27,this.time-this.holdStart)*smooth(.08,.43,this.pump)
      this.releaseListener?.release(this.time,a.index+(down?1:0),dt,charge,q.center,music.mode==='beat',relative,water)
      this.valley=q.center*charge
      this.releasePoints=q.release*charge
      this.timingPoints=q.rhythm*charge
      this.accelerate(.17*this.valley)
    }
    if(!this.diving&&dive)this.holdStart=this.time
  }
  private gravityFor(aim:{y:number;duration:number}){
    // Solve the semi-implicit Euler displacement, including its half-step.
    const t=aim.duration
    return clamp(2*(this.y-aim.y+this.vy*t)/(t*(t+STEP)),1.9,26)
  }
  /** A pumped takeoff should let the player choose *where* to land.
   * Estimate a range on the next moving face. Glide can reach the lower
   * end. The upper end bounds how quickly a dive can pull the board down
   * through the rising lip, even if pressed early. No board position,
   * tilt, velocity or input timing is overridden by these bounds. */
  private glideRange(index:number,strength:number){
    this.face=index
    this.charge=strength
    this.replan=false
    const base=20.8*this.gScale**2
    const lower=this.intercept(index,.652,this.vx,this.impulse)
    const upper=this.intercept(index,.225+.112*strength,this.vx,this.impulse,0,true)
    const benefit=smooth(.19,.62,strength)
    const n=Math.min(this.envelope.length-1,Math.round(upper.duration/STEP))
    const y0=this.y,L=lower.duration
    // On a steep *growing* lip the clearance constraint can come before
    // the intended landing. Solve both bounds of the ballistic family:
    // constant gravity, and the parabola passing through the lower point.
    let minimum=this.vy
    for(let i=1;i<=n;i++){
      const t=i*STEP
      const reserve=Math.min(.235,.75*t)
      const delta=this.envelope[i]+reserve-y0
      const k=(t+STEP)/(L+STEP)
      if(k<.98)minimum=Math.max(minimum,delta/t+.5*base*(t+STEP),
        (delta/t-k*(lower.y-y0)/L)/(1-k))
    }
    // Tall, quick ramps need clearance based on the future lip. A hard
    // 21 m/s cap here could override that solution and hit a rising crest.
    if(this.lastJump===this.time)this.vy=Math.min(28,lerp(this.vy,minimum,benefit))
    const minG=this.gravityFor(lower)
    this.glideGravity=lerp(base,Math.max(base,minG),benefit)
    let ceiling=this.glideGravity*DIVE_PULL
    for(let i=1;i<=n;i++){
      const t=i*STEP
      const reserve=Math.min(.11,.39*t,.25*(upper.duration-t))
      ceiling=Math.min(ceiling,2*(y0+this.vy*t-this.envelope[i]-reserve)/(t*(t+STEP)))
    }
    const t=upper.duration
    this.safeUntil=this.time-STEP+t
    this.safeHeight=y0+this.vy*t-.5*ceiling*t*(t+STEP)
  }
  private fall(acceleration:number){
    const t=this.safeUntil-this.time+STEP
    if(t<STEP*.75||this.charge<=.08)return acceleration
    const limit=2*(this.y-this.safeHeight+this.vy*t)/(t*(t+STEP))
    const pull=Math.min(acceleration,Math.max(this.glideGravity,limit))
    return lerp(acceleration,pull,smooth(.19,.62,this.charge))
  }
  private steerLift(dive:boolean){
    // Re-evaluate the *current* input on both edges. A brief press near the
    // top of a musical launch no longer locks in the rest of the descent.
    const changed=dive!==this.liftHeld
    if(!this.replan&&!changed&&(!this.settleLift||this.time<this.settleLift))return
    this.settleLift=0
    this.replan=false
    this.liftHeld=dive
    const late=smooth(.08,.98,this.air/this.dropSpan)
    const phase=dive?.291+.175*late:.61
    const aim=this.intercept(this.targetArc,phase,this.vx,this.impulse)
    // Bounded aerodynamic force only. Never teleport the rider or rotate
    // their velocity to the face, even when the remaining window is short.
    if(aim.duration>STEP){
      const t=aim.duration
      const g=2*(this.y-aim.y+this.vy*t)/(t*(t+STEP))
      // Pitch into the turn immediately, then trim for the longer glide.
      const turn=changed?smooth(.52,1.43,t)*smooth(.14,.43,this.air):0
      this.dropGravity=clamp(g+(dive?12:-12)*turn,dive?2:-8,25)
      if(turn)this.settleLift=this.time+.108
    }
  }

  private touch(slope:number, pace:number,waterV:number,phase:number) {
    const tangent=Math.atan(slope)
    const speed=this.vx*Math.cos(tangent)+(this.vy-waterV)*Math.sin(tangent)
    const downAngle=Math.atan2(this.vy-waterV,this.vx)
    const mismatch=.76*Math.abs(tangent-downAngle)+.24*Math.abs(this.angle-tangent)
    const lifted=this.lifting
    const controlled=this.diveLatch || this.time-this.lastDive < 1.25 || this.forced
    this.lastLand=this.time
    this.dropGravity=0
    this.pressure=this.feather=0
    this.face=-1
    this.targetArc=-1
    this.longestAir=Math.max(this.air,this.longestAir)
    this.grounded=true
    this.groundSpeed=clamp(speed,pace*.73,pace*1.52)
    let judged:'lift'|'unused'|'miss'|'perfect'|'smooth'=lifted?'lift':'unused'
    let releasePaid=0,timingPaid=0
    if(this.air>.21 && controlled) {
      // A downhill contact is always playable. Matching the travel direction earns more.
      if(slope<-.085 && this.vy-waterV<2.1) {
        this.link()
        this.smoothLandings++
        // Timing matters even on assisted descents. Sweeping through the
        // steep centre of the face at its tangent earns the full bonus.
        const perfect=slope<-.225 && mismatch<.44 && phase>.315 && phase<.655
        if(perfect) this.perfect++
        const quality=1-clamp(.88*mismatch+.98*Math.abs(phase-.48))
        const carry=this.rollingCarry/Math.max(STEP,this.segmentTime)
        const {line,speed:run}=landingValue(perfect,quality,carry)
        const m=this.multiplier
        let points=this.points('landings',line*m)+this.points('speed',run*m),landingBonus=0
        if(lifted){
          this.liftLandings++
          this.lastLiftLand=this.time
          landingBonus=this.points('return',returnValue(perfect)*m)
          this.liftPoints+=landingBonus
          points+=landingBonus
        }else{
          releasePaid=this.points('releases',this.releasePoints*m)
          timingPaid=this.points('rhythm',this.timingPoints*m)
          points+=releasePaid+timingPaid
          judged=perfect?'perfect':'smooth'
        }
        this.accelerate((perfect?.22:.124)+.09*(lifted?this.liftPrecision:this.valley))
        this.notify(perfect?'perfect':'smooth',points,undefined,{lift:lifted,landingBonus,precision:lifted?this.liftPrecision:this.valley})
        this.groundSpeed=clamp(Math.max(pace*1.10,this.groundSpeed)+(perfect?1.7:.6),pace,pace*1.56)
        this.lastSmooth=this.time
      } else {
        this.chain=0
        this.misses++
        this.lastMiss=this.time
        this.groundSpeed=clamp(speed*.61,pace*.57,pace*.86)
        this.impulse=0
        this.notify('miss')
      }
    } else if(this.air>.21 && this.chain && slope>=-.085) {
      this.chain=0
      this.misses++
      this.lastMiss=this.time
      this.groundSpeed=pace*.76
      this.notify('miss')
    }
    if(this.lastMiss===this.time){this.drive*=.12;this.surge=0}
    this.releaseListener?.end(this.time,this.lastMiss===this.time?'miss':judged,releasePaid,timingPaid)
    this.rollingCarry=this.segmentTime=this.releasePoints=this.timingPoints=this.valley=0
    this.diveLatch=false
    this.forced=false
    this.air=0
    this.vx=this.groundSpeed*Math.cos(tangent)
    this.vy=this.groundSpeed*Math.sin(tangent)+waterV
  }

  /** A read-only observer can record completed simulation steps. */
  observeStep?: (firstEvent:number)=>void
  releaseListener?:ReleaseListener

  /** Fixed 120 Hz physics runs on the audio clock, independent of render frame rate. */
  advance(until:number, dive:boolean) {
    const target=Math.min(this.chart.duration,until)
    while(this.time+STEP<=target+1e-8){
      const first=this.events.length
      this.step(dive)
      this.observeStep?.(first)
    }
  }
  private step(dive:boolean) {
    const dt=STEP
    this.time+=dt
    this.checkRelease(dive)
    if(dive!==this.diving){
      if(!dive&&!this.grounded)this.feather=this.pressure
    }
    this.diving=dive
    if (dive) this.lastDive=this.time
    while (this.section+1<this.chart.sections.length && this.chart.sections[this.section+1].start<=this.time) {
      this.section++
    }
    const timeline=this.course.timeline(this.time)
    const pace=timeline.pace
    const pos=this.course.at(this.x)
    const slope=pos.slope
    const scale=1/Math.sqrt(1+slope*slope)
    if(this.targetArc>=0)this.steerLift(dive)
    else if(this.replan&&this.face>=0){
      this.replan=false
      if(this.safeUntil-this.time>.24)this.glideRange(this.face,this.charge)
    }
    this.impulse=damp(this.impulse,0,1.84,dt)
    if(this.grounded) {
      // Preserve the original launch calibration, with the local swell
      // duration replacing a fixed beat count. Never change it in mid-air.
      this.gScale=liftScale(timeline.span)
      if(dive && slope<.045) this.pump=clamp(this.pump+dt*(.95+1.91*Math.max(0,-slope)))
      if(!dive && slope<-.2) this.pump*=Math.exp(-dt*.68)
      // Tangential gravity, board drag, and propulsion. Staying tucked on an ascent
      // pins the deck down and trades most of the downhill gain for lost speed.
      const gravity=(dive ? 40 : 14)*this.gScale
      const thrust=(pace + this.impulse*5.2-this.groundSpeed)*1.48
      this.groundSpeed=clamp(this.groundSpeed+dt*(-gravity*slope*scale+thrust),pace*.55,pace*1.62)
      this.vx=this.groundSpeed*scale
      this.vy=this.vx*slope+pos.velocity
      const rise=pos.arc.dy>0
      const velocityFactor=clamp(this.groundSpeed/pace-.84)
      const normal=gravity*scale + this.vx*this.vx*pos.curvature*scale
      // Charged rails unweight just past the trough. A skim with no
      // deliberate pump still needs to reach the convex part of the lip.
      const rail=.105+.42*(1-smooth(.16,.88,this.pump))
      const pop=rise && (this.pump>.09?pos.progress>rail:pos.progress>.5&&(normal<0||pos.progress>.82))
      if(!dive && !this.armed && pop && this.time-this.lastLand>.078) {
        const strength=clamp(this.pump+.16*velocityFactor)
        // Longer waves need a higher launch. Estimate the time to the next
        // downhill face, allowing for the moving current. Only a charged dive
        // gets the full effect of the lip. Gravity and later input stay live.
        const target=this.course.arcs[pos.arc.index+1] ?? pos.arc
        const vx=Math.max(this.vx,pace*.94)
        this.gScale*=lerp(.871,1,smooth(.09,.52,pos.progress))
        const aim=this.intercept(target.index,.47,vx,this.impulse,20.8*this.gScale**2)
        const flight=clamp(aim.duration,.74,2.95)
        const dy=aim.y-this.y
        const lift=clamp(13.2*flight*this.gScale**2+.93*dy/flight,5.25,20)
        const low=clamp(this.vy+1.9,5.18,lift*.86)
        const clearLip=currentSpeed(this.x,vx,timeline)*slope+pos.velocity+1.75*this.gScale
        const vy=Math.max(aim.clearance,clearLip,lerp(low,lift,clamp(strength*1.17)))
        this.diveLatch=this.pump>.1
        this.fly(vy,vx)
        this.glideRange(target.index,strength)
        this.notify('jump')
      }
    }
    if(!this.grounded) {
      this.air+=dt
      if(this.lifting){
        const air=airValue(this.air)*this.takeoffFactor
        if(air>this.airAward){
          const paid=this.points('airtime',air-this.airAward)
          this.liftPoints+=paid
          this.airAward=air
          this.notify('airtime',paid,undefined,{lift:true})
        }
      }
      this.longestAir=Math.max(this.air,this.longestAir)
      // A board changes trim on the next 120 Hz tick. Hand back a
      // bounded fraction of the downward impulse as lift on release.
      this.pressure=damp(this.pressure,dive?1:0,dive?16:21,dt)
      this.feather=dive?0:damp(this.feather,0,6.8,dt)
      const glide=this.glideGravity*(1-this.feather*1.36)
      const gravity=this.targetArc>=0?this.dropGravity:
        this.fall(dive?this.glideGravity*(DIVE_PULL+1.53*(1-this.pressure)):glide)
      this.vy=Math.max(-36,this.vy-dt*gravity)
      this.vx=damp(this.vx,pace*(1.015+.25*this.impulse),.66,dt)
      if(dive && this.pressure>.24) this.diveLatch=true
    }

    this.currentV=currentSpeed(this.x,this.vx,timeline)
    this.x+=this.currentV*dt
    this.travel(dt,pace)
    this.course.setTime(this.time)
    const next=this.course.at(this.x)
    if(!this.grounded) {
      this.y+=this.vy*dt
      if (this.y<=next.y) { this.y=next.y; this.touch(next.slope,pace,next.velocity,next.progress) }
    }
    if(this.grounded) this.y=next.y

    let desired=Math.atan(next.slope)
    if(!this.grounded) {
      const pitch=Math.atan2(this.vy,this.vx)*(dive?.8:.52)+(dive?-.265:.087)
      const approach=1-smooth(.06,1.9,this.y-next.y)
      desired=lerp(pitch,desired,approach*(this.vy<0?.85:.35))
    }
    this.angle=damp(this.angle,desired,this.grounded?32:22,dt)
    if(!Number.isFinite(this.y)) throw new Error('Invalid board state')
    this.history.record(this)
  }
}
