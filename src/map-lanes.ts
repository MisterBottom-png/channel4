import type { Chart } from './analysis.ts'
import { clamp, lerp } from './math.ts'
import { instruments, type Instrument } from './music/parts.ts'

export const lenses=['Overview','Lines','Parts','Form','Choices'] as const
export type Lens=typeof lenses[number]
export const names:Record<Lens,string[]>={
  Overview:['Spectrum','Melody','Tension','Release'],
  Lines:['Lead','Bass','Rival','Trust'],
  Parts:['Support','Attacks','Sustain','Focus'],
  Form:['Change','Returns','Focus','Edges'],
  Choices:['Heard','Chosen','Skipped','Valleys']
}
export const keys:Record<Lens,string>={
  Overview:'Blue beats · Mint attacks in Flow · White dots for landings',
  Lines:'Pitch rises upward. Gaps indicate low support. Trust is confidence in the tracked line.',
  Parts:'Each lane shows a strength estimate. The dotted line marks the threshold for naming the selected part.',
  Form:'Paired ribbons link returns. Peaks mark changes in the arrangement. Gold ticks are handovers.',
  Choices:'Intended events, selected crests and skipped alternatives. Release marks compare the input and the moving valley.'
}
export const subjects=instruments
export function laneAt(c:Chart,instrument:Instrument){
  return c.listening.layers.parts.lanes[instruments.indexOf(instrument)]
}
const coral='#fb809b',gold='#ffd17c',cyan='#75d9ff',mint='#55eada',lilac='#bfa3ff'
type Paint={
  ctx:CanvasRenderingContext2D
  c:Chart
  start:number
  end:number
  width:number
  x:(t:number)=>number
  edge:(i:number)=>number
  label:(text:string,x:number,y:number,color:string,size?:number,weight?:number)=>void
  line:(x1:number,y1:number,x2:number,y2:number,color:string,size?:number)=>void
}
export function paintLanes(lens:Lens,part:Instrument,{ctx,c,start,end,width,x,edge,label,line}:Paint){
  const {layers:l,story:s}=c.listening
  const point=(row:number,v:number)=>lerp(edge(row)-3,edge(row-1)+3,clamp(v))
  function mark(row:number,t:number,v:number,color:string,size=1.6){
    if(t<start||t>end)return
    line(x(t),point(row,0),x(t),point(row,.09+.91*v),color,size)
  }
  function bar(row:number,a:number,b:number,color:string,title?:string){
    const from=x(Math.max(start,a)),to=x(Math.min(end,b))
    if(to<=from)return
    const top=point(row,1),bottom=point(row,0)
    ctx.fillStyle=color+'3a'
    ctx.fillRect(from,top,to-from,bottom-top)
    line(from,top,from,bottom,color,1.3)
    if(title&&to-from>title.length*6+5)label(title,(from+to)/2,point(row,.5),color,10.5,560)
  }
  function trace(row:number,values:ArrayLike<number>,color:string,hz:number,scale=1,mask?:Float32Array){
    const lo=Math.max(0,Math.floor(start*hz)),hi=Math.min(values.length,Math.ceil(end*hz)+1)
    const stride=Math.max(1,Math.floor((hi-lo)/width))
    let open=false
    ctx.beginPath()
    for(let i=lo;i<hi;i+=stride){
      let j=i
      if(stride>1)for(let k=i+1;k<Math.min(hi,i+stride);k++)
        if(mask?mask[k]>mask[j]:values[k]>values[j])j=k
      if(mask&&(mask[j]<.18||values[j]<=0)){open=false;continue}
      const u=x(j/hz),v=point(row,mask?(values[j]-20)/78:values[j]*scale)
      if(open)ctx.lineTo(u,v)
      else{ctx.moveTo(u,v);ctx.lineTo(u+.55,v)}
      open=true
    }
    ctx.lineWidth=1.6
    ctx.strokeStyle=color
    ctx.stroke()
  }
  if(lens==='Lines'){
    trace(5,l.lead.pitch,mint,l.hz,1,l.lead.presence)
    trace(6,l.bass.pitch,cyan,l.hz,1,l.bass.presence)
    trace(7,l.rival.pitch,coral,l.hz,1,l.rival.presence)
    if(l.ensemble)trace(8,l.ensemble.reliability,lilac,l.hz)
    return
  }
  if(lens==='Parts'){
    const a=laneAt(c,part)
    trace(5,a.confidence,cyan,l.hz,1/255)
    if(a.threshold<=255){
      ctx.setLineDash([3,5])
      line(x(start),point(5,a.threshold/255),x(end),point(5,a.threshold/255),gold)
      ctx.setLineDash([])
    }
    trace(6,a.onset,gold,l.hz,1/255)
    trace(7,a.sustain,mint,l.hz,1/255)
    trace(8,a.prominence,lilac,l.hz,1/255)
    return
  }
  if(lens==='Form'){
    trace(5,s.changes.novelty,mint,s.changes.hz)
    for(const a of s.links){
      if(a.start<start&&a.priorEnd<start||a.prior>end)continue
      const color=a.support>.65?gold:lilac
      const z=point(6,.12),h=point(6,.22+.76*a.support)
      const u=x(a.prior),v=x(a.start)
      ctx.beginPath();ctx.moveTo(u,z);ctx.bezierCurveTo(u,h,v,h,v,z)
      ctx.strokeStyle=color+'ab';ctx.lineWidth=1.5;ctx.stroke()
      line(u,z,x(a.priorEnd),z,color+'a0',2.2)
      line(v,z,x(a.end),z,color,2.2)
    }
    for(const p of s.performance?.phrases??[]){
      if(p.leader!=='unknown')bar(7,p.start,p.end,p.solo?mint:cyan,p.leader)
    }
    for(const h of s.performance?.handovers??[])if(h.supported)mark(7,h.time,h.strength,gold,2.3)
    for(const q of s.proposals)mark(8,q.time,q.support,lilac)
    for(const a of s.sections)bar(8,a.start,a.end,a.role==='unknown'?cyan:gold,a.role==='unknown'?'':a.role)
    return
  }
  if(lens==='Choices'){
    const visits=new Map(c.plan?.reference?.passes.map(pass=>[pass.expected,pass.time]))
    for(const e of s.events)mark(5,e.peak,e.salience*e.reliability,cyan+'c8',1.25)
    for(const d of c.plan?.decisions??[]){
      if(d.action==='declined')mark(7,d.intended,clamp(d.rank),coral)
      if(d.planned===null||d.action==='support')continue
      mark(6,d.planned,d.action==='launch'?1:.71,d.action==='launch'?gold:mint)
      const time=visits.get(d.planned)
      if(time!==undefined)mark(6,time,.3,'#fff')
    }
    for(const r of c.plan?.reference?.releases??[]){
      if(r.valley!=null)mark(8,r.valley,.97,'#fff')
      mark(8,r.input,.6,r.offset==null?lilac:Math.abs(r.offset)>.07?coral:mint,2.6)
    }
  }
}
