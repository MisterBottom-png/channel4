import { releases } from './release.ts'
import { genuineBeat } from './arrange.ts'
import type { Ride, BoostVerdict } from './physics.ts'
import type { ScoreCard } from './scoring.ts'
import type { Plan } from './terrain.ts'
import { rhythm } from './analysis.ts'
import { clamp } from './math.ts'

export type BoardTrace=NonNullable<Plan['reference']>
export interface BoostPress {
  time:number
  beat:number|null
  offset:number|null
  grade:BoostVerdict
  accepted:boolean
}
export interface FlightRecord {
  peak:number
  takeoffAt:number|null
  offset:number|null
  result:'passed'|'aloft'|'perfect'|'smooth'|'miss'
  takeoff:number
  airtime:number
  landing:number
  seconds:number
}
export type RideReview=BoardTrace & {
  flights:FlightRecord[]
  boosts:BoostPress[]
  totals:{
    presses:number
    pressesPerMinute:number
    holdSeconds:number
    attempts:number
    boosts:number
    grades:Record<BoostVerdict,number>
    perfect:number
    smooth:number
    misses:number
    score:number
    breakdown:ScoreCard
    bestChain:number
    peakSpeed:number
    liftoffs:number
    liftLandings:number
    scheduled:number
    within70ms:number
    medianOffsetMs:number|null
  }
}

/** Observe the real board as it passes the moving geometry, even on a
 * device which renders several simulation steps at once. No corrective
 * input, playback or second simulation. Only the current run is retained. */
export function observe(ride:Ride){
  const {course,chart}=ride
  const capture=releases(ride)
  const peaks=course.arcs.filter(a=>a.dy<0&&a.start>0&&a.start<chart.duration)
  const trace:BoardTrace={holds:[],passes:[],contacts:[]}
  const {holds,passes,contacts}=trace
  const boosts:BoostPress[]=[]
  const flights:FlightRecord[]=course.lifts.map(({time})=>({peak:time,takeoffAt:null,offset:null,
    result:'passed',takeoff:0,airtime:0,landing:0,seconds:0}))
  let flying:FlightRecord|undefined
  let prevTime=ride.time,previousDive=ride.diving
  let relative=peaks.length?course.arc(peaks[0].index).x-ride.x:0
  ride.observeStep=(firstEvent)=>{
    capture.step()
    if(ride.diving!==previousDive){
      if(ride.diving)holds.push({start:prevTime,end:chart.duration})
      else if(holds.length)holds[holds.length-1].end=prevTime
      previousDive=ride.diving
    }
    const target=peaks[passes.length]
    if(target){
      const after=course.arc(target.index).x-ride.x
      if(after<=0){
        const fraction=clamp(relative/Math.max(1e-8,relative-after))
        const time=prevTime+(ride.time-prevTime)*fraction
        passes.push({expected:target.start,time,height:Math.max(0,ride.height),airborne:!ride.grounded})
        const next=peaks[passes.length]
        if(next)relative=course.arc(next.index).x-ride.x
      }else relative=after
    }
    for(let i=firstEvent;i<ride.events.length;i++){
      const e=ride.events[i]
      if(e.type==='drop'){
        flying=flights.find(p=>Math.abs(p.peak-e.at)<.24)
        if(flying){
          flying.takeoffAt=e.at
          flying.offset=e.offset??null
          flying.result='aloft'
          flying.takeoff=e.points
        }
      }
      if(e.type==='airtime'&&flying)flying.airtime+=e.points
      if(e.type==='smooth'||e.type==='perfect'||e.type==='miss'){
        if(flying){
          flying.result=e.type
          flying.landing=e.landingBonus??0
          flying.seconds=e.at-flying.takeoffAt!
          flying=undefined
        }
        const at=course.at(ride.x)
        const phase=at.arc.dy<0?at.progress:at.progress-1
        contacts.push({time:e.at,kind:e.type,phase})
      }
    }
    prevTime=ride.time
  }
  return {
    boost(at:number,accepted:boolean){
      const b=rhythm(chart,at)
      const beat=b.mode==='beat'?genuineBeat(chart,at)?.time??null:null
      boosts.push({time:at,beat,offset:beat===null?null:at-beat,accepted,grade:ride.boostVerdict})
    },
    complete():RideReview{
      ride.observeStep=undefined
      trace.releases=capture.finish()
      if(previousDive&&holds.length)holds[holds.length-1].end=Math.min(chart.duration,ride.time)
      const errors=passes.map(p=>(p.time-p.expected)*1000).sort((a,b)=>a-b)
      const half=Math.floor(errors.length/2)
      const median=errors.length?(errors.length%2?errors[half]:(errors[half-1]+errors[half])/2):null
      const grades:Record<BoostVerdict,number>={perfect:0,great:0,good:0,flow:0,offbeat:0,repeat:0,charging:0}
      for(const b of boosts)grades[b.grade]++
      if(flying)flying.seconds=ride.time-flying.takeoffAt!
      const totals={grades,breakdown:{...ride.breakdown},bestChain:ride.bestChain,peakSpeed:ride.peakSpeed,
        liftoffs:ride.liftoffs,liftLandings:ride.liftLandings,presses:holds.length,pressesPerMinute:60*holds.length/chart.duration,
        holdSeconds:holds.reduce((n,h)=>n+h.end-h.start,0),
        attempts:boosts.length,boosts:ride.boosts,perfect:ride.perfect,
        smooth:ride.smoothLandings,misses:ride.misses,score:ride.score,scheduled:peaks.length,
        within70ms:errors.filter(v=>Math.abs(v)<=70).length,medianOffsetMs:median}
      return {...trace,boosts,flights,totals}
    }
  }
}

export function reviewStats(trace:BoardTrace,duration:number){
  const count=trace.holds.length
  const errors=trace.passes.map(p=>Math.abs(p.time-p.expected))
  const good=errors.filter(x=>x<=.07).length
  const clean=trace.contacts.filter(c=>c.kind!=='miss').length
  const rate=60*count/duration
  return [count+' '+(count===1?'dive':'dives'),rate.toFixed(1)+' / min',
    errors.length?good+'/'+errors.length+' crests within 70 ms':'No further crest',
    trace.contacts.length?clean+'/'+trace.contacts.length+' clean':'No scored landings'].join(' · ')
}
