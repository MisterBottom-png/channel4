/** Additional runs on a fresh instance of the game board, using the
 * production chart just measured in this tab. The reference makes the
 * decisions. These replays can remove holds, but cannot move or add any.
 * The 200 ms and four-second rules come from the 1.0 press protocol. */
import '../benchmark-entry.ts'
import type { Chart } from '../../src/analysis.ts'
import { Ride, STEP } from '../../src/physics.ts'
import { observe } from '../../src/ride-log.ts'

type Stats={
  controls:{presses:number[],releases:number[]}
  policies:{apex:{score:number,presses:number}}
}
type Session=Window & {
  measuredChart:Chart
  runFile:(quick:boolean,keep:boolean)=>Promise<Stats>
}
const session=window as unknown as Session
const measure=session.runFile
function replay(chart:Chart,{presses,releases}:Stats['controls'],gap:number){
  const ride=new Ride(chart),log=observe(ride)
  const {duration}=chart
  let prior=-Infinity,selected=0,held=false,index=0,minGap=Infinity
  const edges:{t:number,hold:boolean}[]=[]
  presses.forEach((start,i)=>{
    const end=releases[i]??duration
    if(gap>=0&&i<presses.length-1&&end-start<.2-1e-8)return
    if(start-prior<gap-1e-8)return
    edges.push({t:start,hold:true},{t:end,hold:false})
    minGap=Math.min(minGap,start-prior)
    prior=start
    selected++
  })
  let priorAir=0,landings=0,tip=0
  function move(t:number){
    const was=ride.time
    ride.advance(t,held)
    if(was===ride.time)return
    if(ride.grounded&&priorAir>.21){
      const at=ride.course.at(ride.x)
      const phase=at.arc.dy<0?at.progress:at.progress-1
      landings++
      if(Math.abs(phase)<.18)tip++
    }
    priorAir=ride.air
  }
  for(let i=1;i<=Math.ceil(duration*60);i++){
    const t=Math.min(duration,i/60)
    while(index<edges.length&&edges[index].t<=t+1e-9){
      const edge=edges[index++]
      move(edge.t)
      held=edge.hold
    }
    move(t)
    if(!Number.isFinite(ride.x+ride.y+ride.vx+ride.vy+ride.angle)||ride.vx<=0||ride.height < -1e-5)throw Error('Invalid cadence run')
    ride.events.length=0
  }
  const {totals,passes}=log.complete()
  if(selected!==totals.presses||Math.abs(ride.time-duration)>STEP+1e-5||passes.length!==totals.scheduled)throw Error('Incomplete cadence run')
  return {...totals,landings,tip,minGap:Number.isFinite(minGap)?minGap:null,crossings:passes.length}
}
session.runFile=async(quick,keep)=>{
  const run=await measure(quick,true)
  const chart=session.measuredChart
  const passes=[-1,0,2,3,4,5,6].map(gap=>replay(chart,run.controls,gap))
  const [whole,brief,gap2,gap3,gap4,gap5,gap6]=passes
  const {score,presses}=run.policies.apex
  if(score!==whole.score||presses!==whole.presses)throw Error('Control replay mismatch')
  if(!keep)Reflect.deleteProperty(session,'measuredChart')
  return {...run,cadence:{whole,brief,gap2,gap3,gap4,gap5,gap6}}
}
