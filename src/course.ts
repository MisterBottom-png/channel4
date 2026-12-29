import { Tide } from './flow.ts'
import { beatIndex, type Chart } from './analysis.ts'
import { clamp, lerp, randomStream, TAU } from './math.ts'
import { knot, move, type Knot } from './swell.ts'
import { terrain } from './terrain.ts'
import { indexAt } from './music/curves.ts'

/** One continuous cosine arc from a peak to a trough, or a trough to a peak. */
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

function shape(arc: Arc, x: number): Contact {
  const phase = clamp((x-arc.x)/arc.dx)
  const k = Math.PI / arc.dx
  const phi = phase * Math.PI
  const c=Math.cos(phi)
  const a=.5-.5*c
  const slope=.5*arc.dy*k*Math.sin(phi)
  const velocity=lerp(arc.vy0,arc.vy1,a)-slope*lerp(arc.vx0,arc.vx1,phase)
  return {y:arc.y+arc.dy*a,slope,velocity,curvature:.5*arc.dy*k*k*c,progress:phase,arc}
}

export class Course {
  readonly arcs: Arc[] = []
  readonly chart: Chart
  readonly tide:Tide
  readonly first: number
  private lastTimingArc = 0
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
      const mid=lerp(w.start,w.end,.5)
      const pivot=w.dx*w.split
      const index=this.arcs.length
      this.arcs.push({...base,x,y:w.height,dx:pivot,dy:w.bottom-w.height,start:w.start,end:mid,index})
      this.arcs.push({...base,x:x+pivot,y:w.bottom,dx:w.dx-pivot,dy:peaks[i+1].height-w.bottom,start:mid,end:w.end,index:index+1})
      x+=w.dx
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
    const pace=(down.dx+up.dx)/Math.max(.25,up.end-down.start)
    return {x:down.x+(t-down.start)*pace,pace,span:up.end-down.start,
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

  /** Beat positions are used to place the little navigation lights on the lip. */
  markers(from:number,to:number) {
    const arc=this.arcAt(from)
    const beats=this.chart.beats
    const result:{x:number;y:number;strong:boolean;beat:number}[]=[]
    for(let i=beatIndex(beats,arc.start); i<beats.length; i++) {
      const x=this.timeline(beats[i]).x
      if(x>to) break
      if(x>=from){
        const {downbeats}=this.chart
        const k=indexAt(downbeats,beats[i]+.014)
        const strong=downbeats.length>0&&Math.abs(downbeats[k]-beats[i])<.015
        result.push({x,y:this.at(x).y,strong,beat:i})
      }
    }
    // Odd groupings can put the first accent halfway between pulses.
    for(const bar of this.chart.bars){
      if(Number.isInteger(bar.beat)||bar.start<arc.start)continue
      const x=this.timeline(bar.start).x
      if(x>to)break
      if(x>=from)result.push({x,y:this.at(x).y,strong:true,beat:bar.beat})
    }
    return result.sort((a,b)=>a.x-b.x)
  }
}
