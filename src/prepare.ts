import { resolve } from './decisions.ts'
import { releases } from './release.ts'
import { run, stage } from './music/pass.ts'
import { lockAt } from './music/timing.ts'
import { analysisSteps, rhythm, type Chart } from './analysis.ts'
import { Ride, STEP } from './physics.ts'
import { CROSSING_LIMIT, divideRun, terrain, type Plan } from './terrain.ts'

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
  let j=0
  for(const [i,a] of plan.peaks.entries()){
    if(a.start<0||a.start>=chart.duration)continue
    while(j<holds.length&&holds[j].end<a.start)j++
    const t=holds[j]?.end
    const next=plan.peaks[i+1]
    if(!next||t===undefined||t>=a.end||t>=chart.duration||next.source==='lift'||a.source==='lift')continue
    const b=rhythm(chart,t)
    if(b.mode!=='beat'||lockAt(chart,chart.beats[b.nearest])<.86)continue
    const goal=chart.beats[b.nearest]
    if(goal>=chart.duration||goal<=a.start||goal>=a.end)continue
    marks.push({i,t,goal,error:Math.abs(t-goal)})
  }
  return marks
}

function* fitValleys(chart:Chart,plan:Plan){
  const marks=releaseTargets(chart,plan)
  const aligned=(rows:typeof marks)=>rows.filter(p=>p.error<=.07).length
  const before=aligned(marks)
  const report:NonNullable<Plan['valleys']>={syncable:marks.length,adjusted:0,before70ms:before,after70ms:before}
  plan.valleys=report
  if(!marks.length||plan.smoothing>=2)return plan
  const peaks=plan.peaks.slice()
  let changed=0
  for(const m of marks){
    if(m.error<.026||m.error>.34)continue
    const a=peaks[m.i],b=peaks[m.i+1]
    // Preserve the post-flight landing zone and all untrusted timing.
    if(peaks[m.i-1].source==='lift'||lockAt(chart,(m.t+m.goal)/2)<.86)continue
    const shift=(m.goal-m.t)/(a.end-a.start)
    const split=divideRun(a,b,a.split+shift)
    if(Math.abs(split-a.split)<.003)continue
    peaks[m.i]={...a,split}
    changed++
  }
  if(!changed)return plan
  const alternative:Plan={peaks,guards:plan.guards,regularGrid:plan.regularGrid,smoothing:plan.smoothing,decisions:plan.decisions}
  const failure=yield* verify(chart,alternative)
  if(failure){report.rejection=failure;return plan}
  const after=releaseTargets(chart,alternative)
  const total=(rows:typeof marks)=>rows.reduce((s,v)=>s+v.error,0)
  if(aligned(after)<before||total(after)>=total(marks)||after.length!==marks.length||
    after.some((m,i)=>marks[i].i!==m.i)){
    report.rejection='No consistent improvement in release timing'
    return plan
  }
  alternative.valleys={...report,adjusted:changed,after70ms:aligned(after)}
  return alternative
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

export function* prepareSteps(...params:Parameters<typeof analysisSteps>){
  const chart=yield* stage(analysisSteps(...params),0,.84)
  return yield* stage(preflightSteps(chart),.84,1)
}
export function prepare(...params:Parameters<typeof analysisSteps>):Chart{return run(prepareSteps(...params))}
