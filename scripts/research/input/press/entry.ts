import { decodeFile } from '../../../../src/sound.ts'
import { Ride, STEP } from '../../../../src/physics.ts'
import { observe } from '../../../../src/ride-log.ts'
type Input={presses:number[];releases:number[]}
async function recheck({presses,releases}:Input){
  const file=document.querySelector('input')!.files![0]
  const {chart}=await decodeFile(file,new AbortController().signal)
  const {duration,tracking}=chart
  if(!tracking.neural)throw Error('Missing local model')
  const launch=chart.sections.filter(s=>s.launch).map(v=>v.start)
  const crests=chart.plan!.peaks.map(v=>v.start).filter(t=>t>=0&&t<duration)
  const pairs=presses.map((t,i)=>{
    const end=releases[i]??duration
    const next=presses[i+1]
    const l=launch.find(k=>k>=t-1e-8&&k<=end+1e-8)
    return {start:t,end,brief:next!==undefined&&end-t<.2-1e-8,close:next-t<=1.5+1e-8,gap:next===undefined?null:next-t,launch:l??null}
  })
  const variants=['reference','close','brief','gap2','gap3','gap4','gap5','gap6']
  const rows=variants.map((key,i)=>{
    const r=new Ride(chart),log=observe(r)
    const changes:{at:number;down:boolean}[]=[]
    const taps:number[]=[]
    let last=-Infinity
    for(const press of pairs){
      if(i===1&&press.close||i>=2&&press.brief||i>2&&press.start-last<i-1-1e-8)continue
      changes.push({at:press.start,down:true},{at:press.end,down:false})
      last=press.start
      taps.push(last)
    }
    const gaps=taps.slice(1).map((t,k)=>t-taps[k])
    let index=0,held=false,count=0,tip=0,priorAir=0
    const triggers:number[]=[],crossings:number[]=[]
    const peaks=r.course.arcs.filter(x=>x.dy<0&&x.start>0&&x.start<duration)
    const delta=()=>r.course.arc(peaks[crossings.length].index).x-r.x
    function move(t:number){
      const initial=r.time
      const before=crossings.length<peaks.length?delta():0
      r.advance(t,held)
      if(r.time===initial)return
      if(crossings.length<peaks.length&&delta()<=0){
        const frac=before>0?before/(before-delta()):0
        crossings.push(initial+frac*(r.time-initial))
      }
      if(r.grounded&&priorAir>.21){
        count++
        const at=r.course.at(r.x)
        const phase=at.arc.dy<0?at.progress:at.progress-1
        if(Math.abs(phase)<.18)tip++
      }
      for(const e of r.events)if(e.type==='drop')triggers.push(e.at)
      r.events.length=0
      priorAir=r.air
      if(!Number.isFinite(r.x+r.y+r.vx+r.vy+r.angle)||r.height<-1e-5||r.vx<=0)throw Error('Invalid trajectory')
    }
    for(let s=1;s<=Math.ceil(duration*60);s++){
      const t=Math.min(duration,s/60)
      while(index<changes.length&&changes[index].at<=t+1e-9){
        const edge=changes[index++]
        move(edge.at)
        held=edge.down
      }
      move(t)
    }
    const review=log.complete()
    if(taps.length!==review.totals.presses||Math.abs(r.time-duration)>STEP+1e-5)throw Error('Incomplete replay')
    if(review.passes.length!==crests.length-1||triggers.length!==launch.length)throw Error('Missing passage or launch')
    const worst=Math.max(0,...review.passes.map(p=>Math.abs(p.time-p.expected)*1000))
    const liftError=Math.max(0,...triggers.map((t,j)=>Math.abs(t-launch[j])*1000))
    return {key,...review.totals,elapsed:r.time,landings:count,tip,worst,liftError,lifts:triggers.length,
      minGap:gaps.length?Math.min(...gaps):null,short:gaps.filter(t=>t<1.5-1e-8).length,
      equal:gaps.filter(t=>Math.abs(t-1.5)<=1e-8).length,passes:i===0?crossings:undefined}
  })
  return {duration,crests,launch,beats:chart.tempo.map(t=>t.time),path:tracking.path,
    affected:pairs.filter(p=>p.brief||p.close),rows}
}
Object.assign(window,{recheck})
