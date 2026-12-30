/** Blinded observer of the actual control or candidate. Consumes the same
 * worker result as the ten policies. No reconstruction from a beat file.
 * Exclude padding and unrelated attacks, including on the older engine. */
import '@run'
import { Ride, STEP } from '@subject/physics.ts'
import { rhythm, type Chart } from '@subject/analysis.ts'
import { lockAt } from '@subject/music/timing.ts'
import { LIFT_EARLY,LIFT_LATE } from '@subject/scoring.ts'
import { crestCue } from '@subject/visual/beacon.ts'

function replay(c:Chart,score:number){
 const r=new Ride(c),{course}=r
 const launches=course.lifts.map(({time,from})=>({time,from,visible:null,prompt:null,primed:null,release:null,takeoff:null,landing:null,result:null}))
 const byTime=new Map(launches.map(a=>[a.time,a]))
 const rows=[]
 const positions=new Map<number,number>()
 let valley=course.arcs.findIndex(a=>a.dy>0&&a.start>0)
 const distance=()=>course.arc(valley).x-r.x
 let was=distance(),previous=0,inFlight
 r.observeStep=()=>{
   const q=distance()
   if(q<=0){
     positions.set(valley,previous+(r.time-previous)*was/(was-q))
     valley+=2
     was=distance()
   }else was=q
   previous=r.time
 }
 for(let frame=1;frame<=Math.ceil(c.duration*60);frame++){
   const dive=r.referenceDive()
   const cue=crestCue(r),input=r.time,time=input+STEP
   if(cue){
     const x=byTime.get(cue.peak.time)!
     if(cue.strength>.08)x.visible??=input
     if(cue.prompt)x.prompt??=input
     if(r.liftReady)x.primed??=input
     if(cue.phase==='release')x.release??=input
   }
   if(!dive&&r.grounded&&r.diving&&time<=c.duration+1e-8){
     const {arc:a}=course.at(r.x),peak=r.nextLift
     if(!(peak&&r.liftReady&&time>=peak.time-LIFT_EARLY&&time<=peak.time+LIFT_LATE)){
       const arc=a.index+(a.dy<0?1:0)
       const b=rhythm(c,time),p=c.tempo[b.nearest]
       const trusted=p&&p.time>=0&&p.time<c.duration&&b.mode==='beat'&&lockAt(c,p.time)>=.86&&
         p.confidence>.15&&Math.abs(time-p.time)<=b.period*.501
       const beat=trusted?p.time:null
       rows.push({arc,time,input,beat,beatOffset:beat==null?null:time-beat})
     }
   }
   r.advance(frame/60,dive)
   for(const e of r.events){
     if(e.type==='drop'){
       inFlight=launches.find(x=>Math.abs(x.time-e.at)<.24)
       if(!inFlight)throw Error('Missing approach')
       inFlight.takeoff=e.at
     }
     if(inFlight&&['smooth','perfect','miss'].includes(e.type)){
        inFlight.landing=e.at;inFlight.result=e.type
        inFlight=undefined
     }
   }
   r.events.length=0
 }
 if(score!==r.score||r.misses||r.liftoffs!==launches.length)throw Error('Replay mismatch')
 const releases=rows.map(x=>{
    const valley=positions.get(x.arc)??null
    return {...x,valley,offset:valley==null?null:x.input-valley}
 })
 const live=c.plan?.reference?.releases
 if(live){
   if(live.length!==releases.length)throw Error('Release count mismatch')
   for(const [i,row] of releases.entries()){
     const v=live[i]
     for(const k of Object.keys(row))if(v[k]!==row[k])throw Error('Observer drift in '+k)
   }
 }
 return {launches,releases:live??releases}
}

const w=window as any
const original=w.runFile
w.runFile=async(quick,keep)=>{
 const result=await original(quick,true)
 const c=w.measuredChart
 const trace=replay(c,result.policies.apex.score)
 const e=c.listening,s=e?.story
 const peaks=c.plan.peaks.filter(w=>w.start>=0&&w.start<c.duration)
 result.proof={version:1,peaks,...trace,confidence:c.tempo.map(p=>p.confidence),
   barGrid:c.bars.map(b=>[b.beat,b.meter.confidence,b.meter.groups]),
   observer:c.plan.reference.releases?'independent+live':'independent',
   ...(e?{layers:e.layers.detail,form:s.model,association:s.association,raw:[...e.pulse.raw],asserted:[...e.pulse.asserted],
    spans:e.pulse.spans,rests:e.rests,links:s.links,functions:s.sections,proposals:s.proposals.map(x=>x.time),
    families:s.families,cycles:s.cycles,events:s.events,decisions:c.plan.decisions??[]}:{}),
   contacts:c.plan.reference.contacts,holds:c.plan.reference.holds}
 if(!keep)Reflect.deleteProperty(w,'measuredChart')
 return result
}
