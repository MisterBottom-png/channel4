import { releaseAccent } from './arrange.ts'
import { resolve } from './decisions.ts'
import { releases } from './release.ts'
import { run, stage } from './music/pass.ts'
import { lockAt } from './music/timing.ts'
import { observationSteps, resolveSteps, rhythm, type Chart, type Observation } from './analysis.ts'
import { Ride, STEP } from './physics.ts'
import { CROSSING_LIMIT, SPLIT_TRAVEL, fitFace, terrain, type Plan } from './terrain.ts'

/** Run the same 120 Hz integrator used by the game. The reference rider
 * dives at the apex, pumps downhill, and holds marked ramps to their tip. No
 * teleports or special collision rules are used for this check. */
function* verify(chart:Chart,plan:Plan) {
  const ride=new Ride({...chart,plan})
  const arcs=ride.course.arcs
  for(const w of plan.peaks){
    if(w.start<0||w.start>=chart.duration)continue
    const q=lockAt(chart,w.start)
    if((w.source==='bar'||w.source==='beat')&&q<=.14)return 'Untrusted clock in a free passage'
    if(w.source==='attack'&&q>=.86)return 'Free note in a locked passage'
  }
  for(let i=0;i<arcs.length;i++){
    const a=arcs[i]
    if(!(a.dx>7&&a.end>a.start&&Math.abs(a.dy/a.dx)<.695))return 'Unsafe crest geometry'
    if(i>0){
      const b=arcs[i-1]
      if(Math.abs(b.x+b.dx-a.x)>1e-5||Math.abs(b.y+b.dy-a.y)>1e-5)return 'Gap between adjacent arcs'
    }
  }
  let maxDrift=0,maxHeight=0,last=0,maxError=0,crossings=0,maxSlope=0
  const reference:NonNullable<Plan['reference']>={passes:[],holds:[],contacts:[]}
  const record=releases(ride)
  ride.observeStep=record.step
  const peaks=arcs.filter(a=>a.dy<0&&a.start>0&&a.start<chart.duration)
  const launches=chart.sections.filter(s=>s.launch)
  const opportunities=peaks.filter(a=>a.end<chart.duration&&
    !launches.some(s=>Math.abs(s.start-a.start)<.001)).length
  for(let frame=1;frame<=Math.ceil(chart.duration*60);frame++){
    if(frame%240===0)yield frame/(chart.duration*60)
    const dive=ride.referenceDive()
    const target=peaks[crossings],prevTime=ride.time
    const wasDiving=ride.diving
    const before=target?ride.course.arc(target.index).x-ride.x:0
    ride.advance(frame/60,dive)
    // The final fraction of an audio frame may contain no physics step.
    // Log the input the board processed, using the start of that step.
    if(ride.diving!==wasDiving){
      if(ride.diving)reference.holds.push({start:prevTime,end:chart.duration})
      else reference.holds.at(-1)!.end=prevTime
    }
    if(target){
      const after=ride.x-ride.course.arc(target.index).x
      if(after>=0){
        const pass=prevTime+(ride.time-prevTime)*before/Math.max(.0000001,before+after)
        maxError=Math.max(maxError,Math.abs(pass-target.start))
        reference.passes.push({expected:target.start,time:pass,height:ride.height,airborne:!ride.grounded})
        crossings++
      }
    }
    const contact=ride.course.at(ride.x)
    maxSlope=Math.max(maxSlope,Math.abs(contact.slope))
    if(!Number.isFinite(ride.x+ride.y+ride.vx+ride.vy+ride.angle)||ride.x<last||ride.vx<=0)return 'Invalid motion'
    last=ride.x
    const drift=Math.abs(ride.x-ride.course.timeline(ride.time).x)
    const height=ride.height
    if(height<-.00001||height>42||drift>22||ride.x>=arcs[arcs.length-1].x)return 'Rider outside course bounds'
    maxHeight=Math.max(maxHeight,height)
    maxDrift=Math.max(maxDrift,drift)
    for(const e of ride.events){
      if(e.type==='smooth'||e.type==='perfect'||e.type==='miss'){
        const phase=contact.arc.dy<0?contact.progress:contact.progress-1
        reference.contacts.push({time:e.at,phase,kind:e.type})
      }
    }
    ride.events.length=0
  }
  const landings=ride.smoothLandings,misses=ride.misses
  reference.releases=record.finish()
  plan.reference=reference
  plan.checked={landings,misses,maxDrift,maxHeight,crossings,maxError,maxSlope,opportunities}
  if(chart.duration-ride.time>STEP+.00001)return 'Incomplete run'
  if(maxError>CROSSING_LIMIT||crossings!==peaks.length)return 'Crest timing outside tolerance'
  if(maxSlope>1.075)return 'Excessive moving slope'
  // A musical lift deliberately skips one face. Check every other
  // completed descent instead of imposing a minimum tap rate.
  if(landings<opportunities)return 'Skipped regular descent' 
  if(misses)return 'Reference rider missed '+misses+' landings'
  if(ride.liftoffs!==launches.length||ride.liftLandings!==launches.length)return 'Unreachable musical peak'
  return null
}

/** The visible bottom can arrive earlier than the geometric division of a
 * swell suggests. Measure the input that actually released it. A beat and a
 * precise valley release should be compatible wherever there is room. */
function releaseTargets(chart:Chart,plan:Plan){
  const holds=plan.reference!.holds
  const marks=[]
  const actual=new Map(plan.reference!.releases?.map(r=>[r.arc,r]))
  let j=0
  for(const [i,a] of plan.peaks.entries()){
    if(a.start<0||a.start>=chart.duration)continue
    while(j<holds.length&&holds[j].end<a.start)j++
    const release=actual.get(i*2+1)
    const t=release?.time
    const next=plan.peaks[i+1]
    if(!next||!release||release.beat===null||release.input!==holds[j]?.end||t===undefined||t>=a.end||t>=chart.duration||next.source==='lift'||a.source==='lift')continue
    const b=rhythm(chart,t)
    if(b.mode!=='beat'||lockAt(chart,chart.beats[b.nearest])<.86)continue
    const goal=chart.beats[b.nearest]
    if(!(chart.tempo[b.nearest]?.confidence>.15)||goal>=chart.duration||goal<=a.start||goal>=a.end)continue
    marks.push({i,t,goal,release,nearest:b.nearest,error:Math.abs(t-goal)})
  }
  return marks
}

function* fitValleys(chart:Chart,plan:Plan){
  const marks=releaseTargets(chart,plan)
  const aligned=(rows:typeof marks)=>rows.filter(p=>p.error<=.07).length
  const total=(rows:typeof marks)=>rows.reduce((s,v)=>s+v.error,0)
  const before=aligned(marks)
  const report:NonNullable<Plan['valleys']>={syncable:marks.length,adjusted:0,before70ms:before,after70ms:before,
    checks:[],changes:[]}
  plan.valleys=report
  if(!marks.length||plan.smoothing>=2)return plan
  const edits:typeof report.changes=[]
  const fitted=plan.peaks.slice()
  for(const m of marks){
    if(m.error<.021)continue
    const a=plan.peaks[m.i],b=plan.peaks[m.i+1]
    if(plan.peaks[m.i-1].source==='lift')continue
    // A neighbouring beat may require less travel than forcing a narrow
    // face against its slope limit. Never move a target or a crest.
    const span=a.end-a.start
    // A changed split moves the bottom by dx·ds, and its moving knot's
    // origin by span·ds. The board travels relative to that knot.
    const response=Math.min(1.24,Math.max(.76,m.release.relative/Math.max(3,a.dx/span-m.release.water)))
    const seconds=span/(1+.70*(response-1))
    // A long, slow swell may have room for a larger correction than a short one.
    // Limit the search by supported geometric travel, not a tempo floor.
    const reach=seconds*SPLIT_TRAVEL*2
    // Evaluate the physical input at the beginning of the step as well
    // as the unstretched musical grade at its end. Minimize the maximum
    // of both errors. Among comparably reachable beats prefer an attack.
    const center=(m.t+m.release.input)*.5
    let best=m.error,selected=a,target=m.goal
    for(const j of [m.nearest,m.nearest-1,m.nearest+1]){
      const goal=chart.beats[j]
      if(!(goal>a.start&&goal<a.end&&goal<chart.duration&&Math.abs(goal-m.t)<=reach))continue
      if(lockAt(chart,goal)<.86||!(chart.tempo[j]?.confidence>.15))continue
      let continuous=true
      for(let t=Math.min(goal,m.t)+.05;t<Math.max(goal,m.t);t+=.05){
        if(lockAt(chart,t)<.86){continuous=false;break}
      }
      if(!continuous)continue
      const face=fitFace(a,b,a.split+(goal-center)/seconds)
      const delta=(face.split-a.split)*seconds
      const remaining=Math.max(Math.abs(m.t+delta-goal),Math.abs(m.release.input+delta-goal))
      const sound=remaining<=.045?releaseAccent(chart,goal):0
      const cost=remaining+.06*Math.abs(delta)+.029*(face.bottom-a.bottom)-.042*sound
      if(cost+.001<best){best=cost;selected={...a,...face};target=goal}
    }
    if(Math.abs(selected.split-a.split)<.003)continue
    fitted[m.i]=selected
    edits.push({index:m.i,target,from:a.split,to:selected.split,fill:selected.bottom-a.bottom,
      bend:Math.abs(selected.upCurve-a.upCurve)+Math.abs(selected.downCurve-a.downCurve)})
  }
  if(!edits.length)return plan
  // A second pass is optional. The first pass measured the actual
  // response of this board to this face, including moving water, drag
  // and the selected pump. Invert that secant where the response was
  // well conditioned. No new beat, control or scoring opportunity.
  function* refine(candidate:Plan,actual:typeof marks){
    const targets=new Map(edits.map(e=>[e.index,e.target]))
    const changes:typeof report.changes=[]
    const peaks=candidate.peaks.slice()
    let interest=0
    for(const [k,m] of actual.entries()){
      const a=plan.peaks[m.i],q=peaks[m.i]
      if(m.error<.022||a===q||q.split===a.split)continue
      const prior=marks[k]
      const target=targets.get(m.i)
      if(target===undefined||target!==m.goal)continue
      const response=(m.t-prior.t)/(q.split-a.split)
      const span=a.end-a.start
      if(response<span*.5||response>span*1.6)continue
      const dx=(target-(m.t+m.release.input)*.5)/response
      const patch=fitFace(a,plan.peaks[m.i+1],q.split+Math.max(-.037,Math.min(.037,dx)))
      const delta=patch.split-q.split
      if(Math.abs(delta)*span<.012||Math.abs(m.t+delta*response-target)>m.error-.006)continue
      peaks[m.i]={...a,...patch}
      interest+=Math.min(m.error,Math.abs(delta*response))
      changes.push({index:m.i,target,from:a.split,to:patch.split,fill:patch.bottom-a.bottom,
        bend:Math.abs(patch.upCurve-a.upCurve)+Math.abs(patch.downCurve-a.downCurve)})
    }
    if(!changes.length||interest<.022)return candidate
    const next={...candidate,peaks}
    const fail=yield* stage(verify(chart,next),.70,1)
    const result=fail?[]:releaseTargets(chart,next)
    const rejected=fail??(aligned(result)<aligned(actual)||result.length!==actual.length||
      result.some((m,i)=>actual[i].i!==m.i)||total(result)>=total(actual)?'No stable refinement':null)
    report.checks.push({proposed:changes.length,rejection:rejected})
    if(rejected)return candidate
    const replace=new Map(changes.map(m=>[m.index,m]))
    const full=candidate.valleys!.changes.map(e=>replace.get(e.index)??e)
    next.valleys={...report,adjusted:full.length,after70ms:aligned(result),changes:full}
    return next
  }
  const blocked=new Set<number>()
  for(let trial=0;trial<2;trial++){
    const changes=edits.filter(e=>!blocked.has(e.index))
    if(!changes.length)break
    const peaks=plan.peaks.slice()
    for(const e of changes)peaks[e.index]=fitted[e.index]
    const alt:Plan={peaks,guards:plan.guards,regularGrid:plan.regularGrid,smoothing:plan.smoothing,decisions:plan.decisions}
    const fail=yield* stage(verify(chart,alt),trial*.35,trial*.35+.35)
    const after=fail?[]:releaseTargets(chart,alt)
    const rejection=fail??(aligned(after)<before||total(after)>=total(marks)||after.length!==marks.length||
      after.some((m,i)=>marks[i].i!==m.i)?'No consistent improvement in release timing':null)
    report.checks.push({proposed:changes.length,rejection})
    if(!rejection){
      alt.valleys={...report,adjusted:changes.length,after70ms:aligned(after),changes}
      return chart.listening?.story?.performance?yield* refine(alt,after):alt
    }
    // A changed launch trajectory can spoil the next descent. Roll back
    // both adjacent edits on a lost contact, and retest the *whole* ride
    // once. If that still fails, keep the already verified original.
    if(!trial&&alt.reference){
      const seen=new Set(alt.reference.releases!.map(r=>r.arc))
      for(const row of plan.reference!.releases!)if(!seen.has(row.arc)){
        const k=(row.arc-1)/2
        blocked.add(k-1);blocked.add(k)
      }
      for(const c of alt.reference.contacts)if(c.kind==='miss'){
        const k=peaks.findIndex(w=>w.start<=c.time&&w.end>c.time)
        blocked.add(k-1);blocked.add(k)
      }
      if(edits.some(e=>blocked.has(e.index))&&edits.some(e=>!blocked.has(e.index)))continue
    }
    report.rejection=rejection
    break
  }
  return plan
}

export function* preflightSteps(chart:Chart) {
  const first=terrain(chart)
  const initial=first.peaks.filter(w=>w.start>=0&&w.start<=chart.duration).map(w=>w.start)
  let attempts=0
  const failures:NonNullable<Plan['audit']>['failures']=[]
  function* accepted(input:Chart,plan:Plan,fallback:boolean) {
    attempts++
    const from=1-.5**(attempts-1),to=1-.5**attempts,mid=(from+to)/2
    const failure=yield* stage(verify(input,plan),from,mid)
    if(failure){
      failures.push({smoothing:plan.smoothing,withoutLifts:fallback,reason:failure})
      return
    }
    const suppressed=fallback?chart.sections.filter(s=>s.launch).map(s=>s.start):[]
    plan=yield* stage(fitValleys(input,plan),mid,to)
    plan.audit={initial,attempts,fallback,suppressed,failures}
    resolve(chart,plan,first)
    return {...input,plan}
  }
  for(const smoothing of [0,1,2]){
    const result=yield* accepted(chart,smoothing?terrain(chart,smoothing):first,false)
    if(result)return result
  }
  // An extremely dense or unusual series of lifts may fail the reference
  // route. Keep the detection results and visual cues while taking out
  // the extra flight opportunities. Keep the same confidence and attack curves.
  const safe={...chart,sections:chart.sections.map(s=>({...s,launch:false}))}
  for(const smoothing of [1,2]){
    const result=yield* accepted(safe,terrain(safe,smoothing),true)
    if(result)return result
  }
  throw new Error('Could not verify this course. Try a different audio file.')
}

export function preflight(chart:Chart):Chart{return run(preflightSteps(chart))}

/** Same clock in sequential and overlapped workers. The common feature,
 * layer and acoustic pulse stages end at 70% of music analysis. */
export const OBSERVED=.84*.70
export function* listenSteps(...args:Parameters<typeof observationSteps>){
  const steps=observationSteps(...args)
  for(;;){
    const step=steps.next()
    if(step.done)return step.value
    yield step.value*.84
  }
}
export function* prepareSteps(pcm:Float32Array,rate:number,evidence?:Parameters<typeof resolveSteps>[1],
  air?:Parameters<typeof observationSteps>[2]){
  const input=yield* listenSteps(pcm,rate,air)
  return yield* resumeSteps(input,evidence)
}
export function* resumeSteps(input:Observation,evidence?:Parameters<typeof resolveSteps>[1]){
  const chart=yield* stage(resolveSteps(input,evidence),0,.84)
  return yield* stage(preflightSteps(chart),.84,1)
}
export function prepare(...params:Parameters<typeof prepareSteps>):Chart{return run(prepareSteps(...params))}
