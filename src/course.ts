import { Tide } from './flow.ts'
import { beatIndex, type Chart } from './analysis.ts'
import { clamp, lerp, randomStream, TAU } from './math.ts'
import { knot, move, type Knot } from './swell.ts'
import { terrain } from './terrain.ts'
import { beatMix, lockAt } from './music/timing.ts'
import { indexAt } from './music/curves.ts'

/** One shaped cosine arc from a peak to a trough, or a trough to a peak. */
export interface Arc {
  x: number
  y: number
  dx: number
  dy: number
  start: number
  end: number
  index: number
  vx0:number
  vx1:number
  vy0:number
  vy1:number
  skew:number
  sampled:number
}
export interface Contact {
  y: number
  slope: number
  curvature: number
  /** Vertical water velocity at a fixed point in the frame of the tide. */
  velocity:number
  progress: number
  arc: Arc
}

function angle(u:number,q:number){return Math.PI*(u+q*u*(1-u))}

/** Identical geometry for the launch envelope, actual contact and renderer. */
export function surfaceY(arc:Arc,phase:number) {
  return arc.y+.5*arc.dy*(1-Math.cos(angle(phase,arc.skew)))
}

function shape(arc: Arc, x: number): Contact {
  const phase = clamp((x-arc.x)/arc.dx)
  const k = Math.PI / arc.dx
  const phi=angle(phase,arc.skew)
  const dphi=k*(1+arc.skew*(1-2*phase))
  const ddphi=-2*arc.skew*k/arc.dx
  const c=Math.cos(phi)
  const a=.5-.5*c
  const s=Math.sin(phi)
  const slope=.5*arc.dy*dphi*s
  const velocity=lerp(arc.vy0,arc.vy1,a)-slope*lerp(arc.vx0,arc.vx1,phase)
  return {y:arc.y+arc.dy*a,slope,velocity,curvature:.5*arc.dy*(dphi*dphi*c+ddphi*s),progress:phase,arc}
}

type Light={time:number;x:number;strong:boolean;beat:number|null;opacity:number}

export class Course {
  private lights:Light[]=[]
  readonly arcs: Arc[] = []
  readonly lifts:{time:number;from:number;arc:number}[]=[]
  readonly chart: Chart
  readonly tide:Tide
  readonly first: number
  private lastTimingArc = 0
  private readonly knotSpeeds:number[]=[]
  private readonly knots:Knot[]=[]
  private readonly live:Arc[]=[]
  private clock:number|undefined

  constructor(chart: Chart) {
    this.chart = chart
    this.tide = new Tide(chart)
    const {peaks}=chart.plan??terrain(chart)
    const zero=peaks.findIndex(w=>w.start===0)
    let x = -peaks.slice(0,zero).reduce((sum,p)=>sum+p.dx,0)
    this.first = x
    const base={vx0:0,vx1:0,vy0:0,vy1:0,sampled:-Infinity}
    for (let i=0;i<peaks.length-1;i++) {
      const w=peaks[i]
      if(i===zero) x=0
      const mid=lerp(w.start,w.end,w.split)
      const pivot=w.dx*w.split
      const index=this.arcs.length
      if(w.source==='lift'&&w.start>0&&w.start<chart.duration)
        this.lifts.push({time:w.start,from:peaks[i-1].start,arc:index})
      this.arcs.push({...base,skew:w.downCurve??0,x,y:w.height,dx:pivot,dy:w.bottom-w.height,start:w.start,end:mid,index})
      this.arcs.push({...base,skew:w.upCurve??0,x:x+pivot,y:w.bottom,dx:w.dx-pivot,dy:peaks[i+1].height-w.bottom,start:mid,end:w.end,index:index+1})
      x+=w.dx
    }
    // Share the tangent at each crest. Harmonic means preserve monotonic
    // motion when a long glide feeds into a short, steep answer.
    let lastSpeed=0
    for(const w of peaks){
      const speed=w.dx/(w.end-w.start)
      this.knotSpeeds.push(lastSpeed?2*lastSpeed*speed/(lastSpeed+speed):speed)
      lastSpeed=speed
    }
    const rng=randomStream(chart.seed^0x398823f)
    const add=(x:number,y:number,t:number,peak:boolean)=>{
      this.knots.push(knot(x,y,t,rng()*TAU,1.08+.54*rng(),peak))
    }
    for(const a of this.arcs){
      add(a.x,a.y,a.start,a.dy<0)
      this.live.push({...a})
    }
    const last=this.arcs[this.arcs.length-1]
    add(last.x+last.dx,last.y+last.dy,last.end,true)
    this.placeLights()
  }

  /** The immutable motion parameters used by this exact course. Scenery
   * variation and any live state (clock, positions, player) stay separate. */
  *motionParameters(){
    for(const k of this.knots){yield k.phase;yield k.rate}
  }

  /** No per-frame pass over the entire song. Only evaluate the arcs a
   * collision, a forecast or the current view actually needs. */
  setTime(t:number){ this.clock=t }
  arc(index:number,t=this.clock) {
    if(t===undefined)return this.arcs[index]
    const a=this.live[index]
    if(a.sampled===t)return a
    const p=move(this.knots[index],t),q=move(this.knots[index+1],t)
    a.x=p.x;a.y=p.y;a.dx=q.x-p.x;a.dy=q.y-p.y
    a.vx0=p.vx;a.vx1=q.vx;a.vy0=p.vy;a.vy1=q.vy
    a.sampled=t
    return a
  }
  /** Predict a point on the moving face without changing the course clock. */
  forecast(index:number,progress:number,t:number) {
    const a=this.arc(index,t)
    const x=a.x+progress*a.dx
    return {x,y:shape(a,x).y}
  }

  arcAt(x:number) {
    let a=0, b=this.arcs.length
    while (b-a>1) {
      const mid=(b+a)>>1
      if (x<this.arcs[mid].x) b=mid
      else a=mid
    }
    // The total sideways excursion is smaller than the shortest face.
    const live=this.arc(a)
    if(a&&x<live.x)return this.arc(a-1)
    if(a+1<this.arcs.length&&x>=live.x+live.dx)return this.arc(a+1)
    return live
  }
  at(x:number) { return shape(this.arcAt(x),x) }

  /** Predicted position on the musical grid. The rider's momentum can lead or lag it. */
  timeline(t:number) {
    let i=this.lastTimingArc
    while (i<this.arcs.length-1 && t>=this.arcs[i].end) i++
    while (i>0 && t<this.arcs[i].start) i--
    this.lastTimingArc=i
    const k=i-(i%2)
    const down=this.arcs[k], up=this.arcs[k+1]
    const span=up.end-down.start,u=(t-down.start)/span
    const secant=(down.dx+up.dx)/span
    const a=this.knotSpeeds[k/2]-secant,b=secant-this.knotSpeeds[k/2+1]
    const w=lerp(a,b,u)
    const pace=secant+(1-2*u)*w+u*(1-u)*(b-a)
    return {x:down.x+span*u*(secant+(1-u)*w),pace,span,
      elapsed:t-down.start,remaining:up.end-t,index:k}
  }

  worldPosition(t:number) {
    return this.timeline(t).x+this.tide.displacement(t)
  }

  recharge(beat:number) {
    const {beats}=this.chart
    const t=beats[beat]
    const until=t+this.timeline(t).span
    const i=beatIndex(beats,until)
    return Math.max(1,(until-beats[i]<beats[i+1]-until?i:i+1)-beat)
  }

  /** One local swell between boosts. Only a confident pulse at both
   * ends may snap the charge to a beat. Once earned it cannot drain when
   * the music changes mode or tempo. */
  chargeFrom(t:number,nearest:number){
    const c=this.chart
    const until=t+this.timeline(t).span
    if(Math.min(lockAt(c,t),lockAt(c,until))<.86)return {time:until,blend:0,count:0,beat:0}
    const count=this.recharge(nearest),i=nearest+count
    const agree=Math.min(lockAt(c,t),lockAt(c,until),lockAt(c,c.beats[i]))
    const blend=agree<=.86?0:clamp((agree-.86)/.14)
    const time=lerp(until,c.beats[i],blend)
    return {time,blend,count,beat:i}
  }

  private placeLights(){
    const c=this.chart
    const place=(time:number,strong:boolean,beat:number|null,opacity:number)=>{
      if(opacity<.012||time>=c.duration)return
      this.lights.push({time,x:this.timeline(time).x,strong,beat,opacity})
    }
    for(let i=0;i<c.tempo.length;i++){
      const t=c.beats[i],k=indexAt(c.downbeats,t+.014)
      const strong=c.downbeats.length>0&&Math.abs(c.downbeats[k]-t)<.015
      const w=beatMix(lockAt(c,t))
      place(t,strong,i,w*w)
    }
    // A group can start between two pulses in asymmetric meter.
    for(const bar of c.bars)if(!Number.isInteger(bar.beat)){
      const w=beatMix(lockAt(c,bar.start))
      place(bar.start,true,bar.beat,w*w)
    }
    // Dim, round motes at independent entrances replace the diamonds.
    for(const a of c.attacks??[]){
      const w=1-beatMix(lockAt(c,a.time))
      place(a.time,false,null,w*w*(.33+.52*a.strength))
    }
    this.lights.sort((a,b)=>a.x-b.x)
    this.lastTimingArc=0
  }
  markers(from:number,to:number) {
    const lights=this.lights
    let a=0,b=lights.length
    while(a<b){
      const k=(a+b)>>1
      if(lights[k].x<from)a=k+1
      else b=k
    }
    const result:(Light&{y:number})[]=[]
    for(let i=a;i<lights.length&&lights[i].x<=to;i++){
      const m=lights[i]
      result.push({...m,y:this.at(m.x).y})
    }
    return result
  }
}
