import { lockAt } from './music/timing.ts'
import { analyze, type Chart } from './analysis.ts'
import { Ride, STEP } from './physics.ts'
import { CROSSING_LIMIT, terrain, type Plan } from './terrain.ts'

/** Run the same 120 Hz integrator used by the game. The reference rider
 * presses on the downhill face and dives again at the apex. No corrective
 * teleports or special collision rules are used for this check. */
function verify(chart:Chart,plan:Plan) {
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
  const peaks=arcs.filter(a=>a.dy<0&&a.start>0&&a.start<chart.duration)
  const launches=chart.sections.filter(s=>s.launch)
  const opportunities=peaks.filter(a=>a.end<chart.duration&&
    !launches.some(s=>Math.abs(s.start-a.start)<.001)).length
  for(let frame=1;frame<=Math.ceil(chart.duration*60);frame++){
    const dive=ride.grounded?ride.course.at(ride.x).slope<0:ride.vy<0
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
  plan.reference=reference
  plan.checked={landings,misses,maxDrift,maxHeight,crossings,maxError,maxSlope,opportunities}
  if(chart.duration-ride.time>STEP+.00001)return 'Incomplete run'
  if(maxError>CROSSING_LIMIT||crossings!==peaks.length)return 'Crest timing outside tolerance'
  if(maxSlope>1.075)return 'Excessive moving slope'
  // A musical lift deliberately skips one face. Check every other
  // completed descent instead of imposing a minimum tap rate.
  if(landings<opportunities)return 'Skipped regular descent' 
  if(misses)return 'Reference rider missed '+misses+' landings'
  return null
}

export function preflight(chart:Chart):Chart {
  const first=terrain(chart)
  const initial=first.peaks.filter(w=>w.start>=0&&w.start<=chart.duration).map(w=>w.start)
  let attempts=0
  const failures:NonNullable<Plan['audit']>['failures']=[]
  function accepted(input:Chart,plan:Plan,fallback:boolean) {
    attempts++
    const failure=verify(input,plan)
    if(failure){
      failures.push({smoothing:plan.smoothing,withoutLifts:fallback,reason:failure})
      return
    }
    const suppressed=fallback?chart.sections.filter(s=>s.launch).map(s=>s.start):[]
    plan.audit={initial,attempts,fallback,suppressed,failures}
    return {...input,plan}
  }
  for(const smoothing of [0,1,2]){
    const result=accepted(chart,smoothing?terrain(chart,smoothing):first,false)
    if(result)return result
  }
  // An extremely dense or unusual series of lifts may fail the reference
  // route. Keep the detection results and visual cues while taking out
  // compulsory jumps. Keep the same confidence and attack curves.
  const safe={...chart,sections:chart.sections.map(s=>({...s,launch:false}))}
  for(const smoothing of [1,2]){
    const result=accepted(safe,terrain(safe,smoothing),true)
    if(result)return result
  }
  throw new Error('Could not verify this course. Try a different audio file.')
}

export function prepare(pcm:Float32Array,rate:number,evidence?:Parameters<typeof analyze>[2]) {
  return preflight(analyze(pcm,rate,evidence))
}
