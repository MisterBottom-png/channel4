/** Browser side of the button-timing and frame-sampling sensitivity tests. */
import { decodeFile,decodeSong,Sound,type Track } from '../../../src/sound.ts'
import { Ride,STEP } from '../../../src/physics.ts'
import { clamp,randomStream } from '../../../src/math.ts'

const seeds=[47397,40391,71068,38061]
const delays=[-.3,-.15,0,.15,.3]
const budgets=[[4,5],[2,3],[1,2],[1,3],[1,4],[0,1]]
const clocks=[
  ['wired',60,0,24,0],['buffer',60,120,24,0],['large',60,240,24,0],
  ['mobile',30,120,24,0],['stalls',60,120,24,180],
  ['unavailable',60,120,-1,0],['stale',60,120,800,0]
] as const
type Control={presses:number[];releases:number[]}
type Variant={delay:number;jitter:number;seed:number;budget:number[]}
function simulate(track:Track,src:Control,{delay,jitter,seed,budget:[n,d]}:Variant){
  const r=new Ride(track.chart)
  const random=randomStream(seed)
  const changes:{at:number;hold:boolean}[]=[]
  const end=track.chart.duration
  let edge=0
  for(let i=0;i<src.presses.length;i++){
    if(!n||i&&Math.ceil(i*n/d)===Math.ceil((i+1)*n/d))continue
    for(const hold of [true,false]){
      const requested=hold?src.presses[i]:src.releases[i]
      if(requested===undefined)continue
      edge=clamp(requested+delay+(2*random()-1)*jitter,edge,end)
      changes.push({at:edge,hold})
    }
  }
  let next=0,down=false,presses=0,held=0,contact=0,tip=0,air=0
  let lift=false,liftTip=0,liftContacts=0
  const peaks=r.course.arcs.filter(x=>x.start>0&&x.start<end&&x.dy<0)
  const position=(i:number)=> (r.course.arc?.(peaks[i].index)??peaks[i]).x-r.x
  let aim=0,early=0,within=0,maxMs=0
  // Check contact at each step, including steps processed on a button event.
  function advance(t:number){
    held+=down?t-air:0
    air=t
    const old=r.time,prior=r.air
    const distance=aim<peaks.length?position(aim):0
    r.advance(t,down)
    if(r.time===old)return
    if(r.events.some(e=>e.type==='drop'))lift=true
    if(r.grounded&&prior>.21){
      const x=r.course.at(r.x)
      const phase=x.arc.dy<0?x.progress:x.progress-1
      contact++
      if(Math.abs(phase)<.18){tip++;if(lift)liftTip++}
      if(lift)liftContacts++
      lift=false
    }
    if(aim<peaks.length&&position(aim)<=0){
      const offset=1000*(old+(r.time-old)*distance/(distance-position(aim))-peaks[aim].start)
      early+=+(offset<0)
      within+=+(Math.abs(offset)<=70)
      maxMs=Math.max(maxMs,Math.abs(offset))
      aim++
    }
    if(!Number.isFinite(r.y+r.x+r.vx+r.vy+r.angle)||r.height<-1e-5||r.vx<=0)throw Error('Invalid trajectory')
    r.events.length=0
  }
  for(let step=1;step<=Math.ceil(end/STEP);step++){
    const t=Math.min(end,step*STEP)
    while(next<changes.length&&changes[next].at<=t+1e-9){
      const change=changes[next++]
      advance(change.at)
      if(change.hold&&!down&&change.at<end)presses++
      down=change.hold
    }
    advance(t)
  }
  if(Math.abs(end-r.time)>STEP+1e-6)throw Error('Replay did not reach the last sample')
  return {score:r.score,presses,held,clean:r.smoothLandings,perfect:r.perfect,miss:r.misses,
    contact,tip,liftContacts,liftTip,early,within,measured:aim,targets:peaks.length,maxMs}
}
function display(track:Track,fps:number,buffer:number,age:number,stall:number){
  // Test double for the device clock only. Keep the actual Sound.start,
  // Sound.time, Ride, forecast, collision surface and audio-clock loop.
  let frame=0,wall=0,onset=NaN
  const now=()=>30000+1000*wall
  const graph=()=>2+wall
  const asset={connect(){},disconnect(){},stop(){},start(at:number){onset=at}}
  const music={gain:{cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}}
  const ctx={
    get currentTime(){return graph()},
    createBufferSource(){return asset},
    getOutputTimestamp:age<0?undefined:()=>({contextTime:graph()-(buffer+age)/1000,performanceTime:now()-age})
  }
  const clock=new Sound()
  const original=Object.getOwnPropertyDescriptor(performance,'now')
  Object.assign(clock,{ctx,music})
  const r=new Ride(track.chart)
  const duration=track.chart.duration
  const peaks=r.course.arcs.filter(x=>x.start>0&&x.start<duration&&x.dy<0)
  const arrivals=track.chart.sections.filter(s=>s.launch)
  const first:number[]=[],lifts:number[]=[]
  let hold=false,t=0,buttons=0
  try{
    Object.defineProperty(performance,'now',{configurable:true,value:now})
    clock.start(track)
    if(!Number.isFinite(onset))throw Error('No scheduled source')
    while(wall<duration+1){
      wall+=1/fps+(++frame%100===0?stall/1000:0)
      const audible=graph()-onset-buffer/1000
      const previous=t
      t=clock.time
      if(!Number.isFinite(t)||t<previous)throw Error('Invalid playback clock')
      r.advance(t,hold)
      const peak=peaks[first.length]
      if(peak&&(r.course.arc?.(peak.index)??peak).x<=r.x)first.push(1000*(audible-peak.start))
      for(const e of r.events)if(e.type==='drop')lifts.push(1000*(audible-arrivals[lifts.length].start))
      r.events.length=0
      const next=r.grounded?r.course.at(r.x).slope<0:r.vy<0
      if(next&&!hold)buttons++
      hold=next
      if(t>=duration-.001)break
    }
    clock.stop()
  }finally{
    if(original)Object.defineProperty(performance,'now',original)
    else Reflect.deleteProperty(performance,'now')
  }
  if(t<duration-.001||!first.every(Number.isFinite)||!lifts.every(Number.isFinite))throw Error('Presentation incomplete')
  return {fps,buffer,age,stall,targets:peaks.length,arrivals:arrivals.length,first,lifts,score:r.score,buttons}
}
async function study(bundled:boolean,controls:Control){
  const f=document.querySelector('input')!.files![0]
  const url=URL.createObjectURL(f)
  const signal=new AbortController().signal
  let track:Track
  try{
    track=bundled?await decodeSong({url,title:f.name,genre:'',length:0,colors:['','','']},0,signal)
      :await decodeFile(f,signal)
  }finally{URL.revokeObjectURL(url)}
  const chart=track.chart
  const crests=chart.plan!.peaks.map(x=>x.start).filter(a=>a>=0&&a<chart.duration)
  const trials:Record<string,ReturnType<typeof simulate>[] >={}
  function attempt(key:string,delay=0,jitter=0,seed=1,budget=[1,1]){
    ;(trials[key]??=[]).push(simulate(track,controls,{delay,jitter,seed,budget}))
  }
  for(const ms of delays)attempt('delay'+(1000*ms),ms)
  for(const ms of [0,.15])for(const seed of seeds)attempt('jitter'+(1000*ms),ms,.07,seed)
  for(const b of budgets)attempt('keep'+b.join('_'),0,0,1,b)
  const frames=Object.fromEntries(clocks.map(([key,fps,buffer,age,stall])=>[key,display(track,fps,buffer,age,stall)]))
  return {crests,duration:chart.duration,tracking:chart.tracking?.path||'original',neural:!!chart.tracking?.neural,trials,frames}
}
Object.assign(window,{study})
