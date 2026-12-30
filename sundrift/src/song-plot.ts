import { names,paintLanes,type Lens } from './map-lanes.ts'
import type { Instrument } from './music/parts.ts'
import { type Chart, HZ, sample } from './analysis.ts'
import { lockAt } from './music/timing.ts'
import type { BoostPress } from './ride-log.ts'
import type { Link } from './audit.ts'
import type { Course } from './course.ts'
import { asTime, clamp, lerp } from './math.ts'
import { BANDS, SPECTRA_PER_SECOND } from './spectrum.ts'

const peach='#ffc068',mint='#56eedc',cyan='#73dffe',rose='#ff7096',purple='#b59cff'
const anchors=['Time','Form','Phrases','Bars','Timing','Spectrum','Melody','Tension','Release','Events','Terrain','Dives']
const strips=[.055,.123,.18,.238,.308,.426,.545,.63,.717,.79,.943,1]
const ticks=strips.map((v,i)=>(v+(strips[i-1]??0))/2)
const heat=Array.from({length:96},(_,i)=>{
  const palette=[[13,24,55],[39,53,117],[132,80,169],[243,108,140],[255,208,111]]
  const r=i/96*4,a=Math.floor(r)
  return 'rgb('+palette[a].map((x,k)=>Math.round(lerp(x,palette[a+1][k],r-a))).join(',')+')'
})

function noteRange(chart:Chart){
  const values:number[]=[]
  for(let i=0;i<chart.register.length;i+=7)if(chart.voicing[i]>.21&&chart.register[i]>0)values.push(chart.register[i])
  values.sort((a,b)=>a-b)
  return [Math.min(52,(values[Math.floor(values.length*.018)]||41)-3),
    Math.max(69,(values[Math.floor(values.length*.982)]||79)+3)]
}

/** A time projection of Course.at, using exactly the time to distance map
 * used by the board. A pixel on any row refers to the same song time. */
export class SongPlot {
  readonly canvas:HTMLCanvasElement
  private chart:Chart
  private course:Course
  private links:Link[]
  private pitches:number[]
  boostMarks:BoostPress[]=[]
  lens:Lens='Overview'
  part:Instrument='bass'
  private left=0
  private pixels=1
  start=0
  end=0
  constructor(canvas:HTMLCanvasElement,chart:Chart,course:Course,links:Link[]){
    this.canvas=canvas
    this.chart=chart
    this.course=course
    this.links=links
    this.pitches=noteRange(chart)
  }
  x(t:number){return this.left+(t-this.start)*this.pixels/(this.end-this.start)}
  seek(clientX:number){
    const bounds=this.canvas.getBoundingClientRect()
    const offset=(clientX-bounds.left)*this.canvas.clientWidth/bounds.width
    return lerp(this.start,this.end,clamp((offset-this.left)/this.pixels))
  }
  render(start:number,end:number){
    const {canvas,chart:c}=this
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(width<1||height<1)return
    this.start=start
    this.end=end
    const span=end-start
    const ratio=Math.min(2.5,devicePixelRatio||1)
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    const small=width<570
    this.left=small?65:94
    const widthPx=this.pixels=width-this.left-(small?7:13)
    const left=this.left,right=left+widthPx
    const pen=canvas.getContext('2d',{alpha:false})!
    pen.scale(ratio,ratio)
    pen.textBaseline='middle'
    pen.fillStyle='#0a1231'
    pen.fillRect(0,0,width,height)
    const x=(t:number)=>this.x(t)
    const line=(x1:number,y1:number,x2:number,y2:number,color:string,size=1)=>{
      pen.strokeStyle=color
      pen.lineWidth=size
      pen.beginPath();pen.moveTo(x1,y1);pen.lineTo(x2,y2);pen.stroke()
    }
    const label=(title:string,px:number,py:number,color:string,font=11,weight=500)=>{
      pen.font=weight+' '+font+'px Outfit, sans-serif'
      pen.fillStyle=color
      pen.fillText(title,px,py)
    }
    const edge=(row:number)=>Math.round(strips[row]*height)+.5
    pen.textAlign='left'
    for(let i=0;i<strips.length;i++){
      const title=i>=5&&i<=8?names[this.lens][i-5]:anchors[i]
      const color=['#94a9cd',purple,'#bdc9e6',peach,cyan,'#bdc9e6',mint,rose,purple,'#bdc9e6',cyan,mint][i]
      const lower=edge(i),upper=i?edge(i-1):0
      if(i%2===1){
        pen.fillStyle='#ffffff04'
        pen.fillRect(0,upper,width,lower-upper)
      }
      if(i!==0)label(title,small?8:14,ticks[i]*height,color,small?10.3:12.5,550)
      line(0,lower,width,lower,'#849eda21')
    }
    label('Time',small?8:14,ticks[0]*height,'#94a9cd',small?10.3:11)
    line(left-.5,0,left-.5,height,'#acd8fa30')
    const step=[.25,.5,1,2,5,10,15,20,30,60,90,120,180,300,600,1200].find(dt=>dt/span*widthPx>=(small?38:55))||1800
    pen.textAlign='center'
    for(let t=Math.ceil(start/step)*step;t<end;t+=step){
      const px=x(t)
      if(px<left+14||px>right-13)continue
      line(px,edge(0)-4,px,height,'#c7e4ff18')
      label(step<1?t.toFixed(2):asTime(t),px,ticks[0]*height,'#b4c6e5',small?10:11)
    }
    pen.save()
    pen.beginPath();pen.rect(left,0,widthPx,height);pen.clip()
    for(const s of c.sections){
      if(s.end<start||s.start>end)continue
      const x1=Math.max(left,x(s.start)),x2=Math.min(right,x(s.end))
      const idx=(s.label.charCodeAt(0)-65)%5
      pen.fillStyle=['#594299','#204f8b','#943d72','#246473','#975c40'][idx]
      pen.fillRect(x1+.6,edge(0)+2,x2-x1-1.2,edge(1)-edge(0)-4)
      if(x2-x1>=10)label(s.label,(x1+x2)/2,(edge(0)+edge(1))/2,'#fff',12,660)
    }
    for(const [i,p] of c.phrases.entries()){
      if(p.end<start||p.start>end)continue
      const a=x(p.start),b=x(p.end)
      const y=edge(1)+4
      const color=p.harmonicConfidence?mint:'#b6baffbb'
      line(a+1,y+4,a+1,y,color)
      line(a+1,y,b-1,y,color,p.harmonicConfidence?2:1)
      line(b-1,y,b-1,y+4,color)
      if(p.harmonicConfidence){
        pen.beginPath();pen.arc(a+1,y+2,2.4,0,Math.PI*2);pen.fillStyle=mint;pen.fill()
      }
      const w=Math.min(right,b)-Math.max(left,a)
      if(w>16)label((w>38?'P':'')+(i+1),(Math.min(b,right)+Math.max(a,left))/2,ticks[2]*height,'#cfccff',small?10:11)
    }
    for(const window of c.timing??[]){
      if(window.end<start||window.start>end||window.mode==='beat')continue
      const u=x(Math.max(start,window.start)),v=x(Math.min(end,window.end))
      pen.fillStyle=window.mode==='free'?'#38e6c11f':'#9f97ff23'
      pen.fillRect(u,edge(2),v-u,edge(4)-edge(2))
      if(v-u>42)label(window.mode==='free'?'Flow':'Blend',(u+v)*.5,ticks[3]*height,mint,10)
    }
    for(const [i,b] of c.bars.entries()){
      if(b.end<start||b.start>end||lockAt(c,b.start)<.86)continue
      const a=x(b.start),b2=x(b.end)
      line(a,edge(2)+3,a,edge(4)-1,peach,1.4)
      line(a,edge(4),a,height,'#ffd78d1b')
      const n=b.meter.numerator+'/'+b.meter.denominator
      if(b2-a>=20)label(b2-a>51?(i+1)+' · '+n:String(i+1),(a+b2)/2,ticks[3]*height,'#ffd69b',10.5)
      for(let j=1,units=0;j<b.meter.groups.length;j++){
        units+=b.meter.groups[j-1]
        const t=lerp(a,b2,units/b.meter.numerator)
        line(t,edge(3)-3,t,edge(3),peach)
      }
    }
    if(!c.bars.length&&c.timing.every(w=>w.mode==='beat'))label('No confident meter',left+widthPx*.5,ticks[3]*height,'#98aacc')
    for(let i=0;i<c.tempo.length;i++){
      const b=c.tempo[i]
      if(b.time<start||b.time>=end||b.confidence===0)continue
      const a=x(b.time),strength=c.accent[i]||0
      pen.globalAlpha=(.46+b.confidence*.54)*lockAt(c,b.time)
      line(a,edge(4)-3,a,lerp(edge(4)-3,edge(3)+2,.29+.71*strength),cyan,widthPx/span>48?2.45:1.28)
    }
    for(const {time,strength} of c.attacks??[]){
      if(time<start||time>=end)continue
      const free=1-lockAt(c,time)
      if(free<=.008)continue
      pen.globalAlpha=free*(.47+.53*strength)
      line(x(time),edge(4)-3,x(time),lerp(edge(4)-3,edge(3)+3,.26+.74*strength),mint,widthPx/span>48?2.45:1.28)
    }
    pen.globalAlpha=1
    // Continuous clock contribution above the events. In an unmetered
    // passage the green line rests at the bottom of the lane.
    pen.beginPath()
    for(let i=0;i<=widthPx;i++){
      const weight=lockAt(c,lerp(start,end,i/widthPx))
      const y=lerp(edge(4)-1,edge(3)+1,weight)
      if(i)pen.lineTo(left+i,y)
      else pen.moveTo(left,y)
    }
    pen.strokeStyle='#9ff9dd99'
    pen.lineWidth=1.1
    pen.stroke()
    if(this.lens==='Overview'){
      const bandH=(edge(5)-edge(4)-4)/BANDS.length
      const columns=Math.min(widthPx,Math.ceil(span*SPECTRA_PER_SECOND))
      const dx=widthPx/columns
      for(let i=0;i<columns;i++){
        const t=lerp(start,end,(i+.5)/columns)
        const j=Math.min(c.spectrum.length-BANDS.length,Math.floor(t*SPECTRA_PER_SECOND)*BANDS.length)
        for(let k=0;k<BANDS.length;k++){
          pen.fillStyle=heat[Math.round(clamp(c.spectrum[j+k])*95)]
          pen.fillRect(left+i*dx,edge(5)-2-(k+1)*bandH,dx+.47,bandH+.44)
        }
      }
      const series=(row:number,values:Float32Array,color:string,fill:boolean,pitch=false)=>{
        const lo=edge(row)-4,hi=edge(row-1)+4
        const count=Math.ceil(Math.min(widthPx*1.6,span*HZ))+1
        pen.beginPath()
        let open=false
        for(let i=0;i<=count;i++){
          const t=lerp(start,end,i/count),px=x(t)
          if(pitch&&sample(c.voicing,t)<.22){open=false;continue}
          const value=sample(values,t)
          const norm=pitch?(value-this.pitches[0])/(this.pitches[1]-this.pitches[0]):value
          const y=lerp(lo,hi,clamp(norm))
          if(!open)pen.moveTo(px,y)
          else pen.lineTo(px,y)
          open=true
        }
        pen.strokeStyle=color;pen.lineWidth=1.54;pen.stroke()
        if(fill){
          pen.lineTo(right,lo);pen.lineTo(left,lo);pen.closePath()
          const g=pen.createLinearGradient(0,hi,0,lo)
          g.addColorStop(0,color+'65');g.addColorStop(1,color+'0b')
          pen.fillStyle=g;pen.fill()
        }
      }
      series(6,c.register,mint,false,true)
      series(7,c.tension,rose,true)
      series(8,c.release,purple,true)
    }else paintLanes(this.lens,this.part,{ctx:pen,c,start,end,width:widthPx,x,edge,line,label})
    const base=edge(10)-4
    const waveY=(t:number)=>{
      this.course.setTime(t)
      const height=this.course.at(this.course.timeline(t).x).y
      return lerp(base,edge(9)+6,clamp((height+1.5)/11.5))
    }
    for(const cue of c.cues){
      if(cue.prepare>end||cue.time<start)continue
      const u=x(cue.prepare),v=x(cue.time),y=edge(9)
      const gradient=pen.createLinearGradient(u,y,v,y)
      gradient.addColorStop(0,'#ffb45700')
      gradient.addColorStop(1,'#ffb45740')
      pen.fillStyle=gradient
      pen.fillRect(u,y,v-u,edge(10)-y)
    }
    pen.beginPath()
    for(let i=0;i<=widthPx*2;i++){
      const t=lerp(start,end,i/(widthPx*2))
      const y=waveY(t)
      if(i)pen.lineTo(x(t),y)
      else pen.moveTo(x(t),y)
    }
    pen.lineWidth=1.85
    pen.strokeStyle=cyan
    pen.stroke()
    pen.lineTo(right,edge(10))
    pen.lineTo(left,edge(10))
    pen.closePath()
    const ocean=pen.createLinearGradient(0,edge(9),0,edge(10))
    ocean.addColorStop(0,'#77f1ffad')
    ocean.addColorStop(1,'#2481ed23')
    pen.fillStyle=ocean;pen.fill()
    const focusY=(edge(8)+edge(9))/2
    for(const link of this.links){
      if(link.type!=='release'&&link.type!=='arrival'||link.time<start||link.time>end)continue
      const a=x(link.time),b=x(link.time+link.delta)
      const col=link.type==='arrival'?peach:purple
      if(this.lens==='Overview')line(a,edge(1),a,focusY,col+'60')
      pen.setLineDash(link.status==='aligned'?[]:[3,3])
      const yt=waveY(link.time+link.delta)
      line(a,focusY,b,yt,col+'cc',1.42)
      pen.setLineDash([])
      const sign=link.type==='arrival'?1:-1
      pen.beginPath()
      pen.moveTo(a-4.9,focusY+3.4*sign);pen.lineTo(a+4.9,focusY+3.4*sign)
      pen.lineTo(a,focusY-5.7*sign);pen.closePath()
      pen.fillStyle=col;pen.fill()
      pen.beginPath();pen.arc(b,yt,2.4,0,Math.PI*2);pen.fill()
    }
    for(const s of c.sections)if(s.launch&&s.start>=start&&s.start<end){
      const px=x(s.start)
      pen.strokeStyle='#ffca64';pen.lineWidth=1.3
      pen.beginPath();pen.arc(px,focusY,8.35,0,2*Math.PI);pen.stroke()
    }
    const test=c.plan?.reference
    if(test){
      const y=(edge(10)+height)/2
      for(const hold of test.holds){
        if(hold.start>end||hold.end<start)continue
        line(x(hold.start),y,x(hold.end),y,mint+'aa',5)
      }
      for(const impact of test.contacts){
        if(impact.time<start||impact.time>end)continue
        const u=x(impact.time)
        line(u,y-5,u,y+5,impact.kind==='miss'?rose:'#fbfff7',impact.kind==='miss'?2.4:1.45)
      }
      for(const b of this.boostMarks){
        if(b.time<start||b.time>end)continue
        const u=x(b.time)
        pen.beginPath();pen.arc(u,y,3.8,0,Math.PI*2)
        const tint=b.grade==='flow'?mint:peach
        pen.fillStyle=b.accepted?tint:'#192341'
        pen.fill();pen.lineWidth=1.15;pen.strokeStyle=tint;pen.stroke()
      }
    }
    pen.restore()
  }
}
