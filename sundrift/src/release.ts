import type { Ride } from './physics.ts'
import { clamp } from './math.ts'
import { genuineBeat } from './arrange.ts'

/** One ordinary release. Seconds are on the retained recording clock.
 * input = left edge of the step and end of the actual hold. time = the
 * scoring evaluation at its right edge. Positive offsets always mean late.
 * No landing quality or automatic crest crossing is a release grade. */
export interface Release {
  input:number;time:number;arc:number
  /** Audited crossing of x_board - x_moving_trough, not a planned split. */
  valley:number|null;offset:number|null
  /** Signed spatial error / relative speed used in the unchanged judge. */
  scoreOffset:number
  /** Relative board / moving knot speeds for inverse geometry fitting. */
  relative:number;water:number
  beat:number|null;beatOffset:number|null
  charge:number;center:number;rhythmic:boolean
  result:'pending'|'replaced'|'miss'|'unused'|'smooth'|'perfect'|'lift'
  landing:number|null;points:number;timingPoints:number
}
export interface ReleaseListener {
  release(time:number,arc:number,scoreOffset:number,charge:number,center:number,rhythmic:boolean,relative:number,water:number):void
  end(time:number,result:Release['result'],points:number,timing:number):void
}

/** Read-only side channel shared by verification and the live observer.
 * Only one moving bottom needs sampling on each physics tick. Keep every
 * release, including replaced and unredeemed inputs on the same descent. */
export function releases(ride:Ride){
  const trace:Release[]=[]
  const {course}=ride
  let prevTime=ride.time,next=course.arcs.findIndex(a=>a.dy>0&&a.start>0)
  const distance=()=>next>=0&&next<course.arcs.length?course.arc(next).x-ride.x:Infinity
  let before=distance(),pending:Release|undefined
  const crossings=new Map<number,number>()
  ride.releaseListener={
    release(time,arc,scoreOffset,charge,center,rhythmic,relative,water){
      if(pending)pending.result='replaced'
      const beat=rhythmic?genuineBeat(ride.chart,time)?.time??null:null
      pending={input:prevTime,time,arc,scoreOffset,relative,water,charge,center,rhythmic,beat,beatOffset:beat==null?null:time-beat,
        valley:null,offset:null,result:'pending',landing:null,points:0,timingPoints:0}
      trace.push(pending)
    },
    end(time,result,points,timing){
      if(!pending)return
      pending.landing=time
      pending.result=result
      pending.points=points
      pending.timingPoints=timing
      pending=undefined
    }
  }
  return {
    step(){
      const after=distance()
      if(after<=0){
        const f=clamp(before/Math.max(1e-8,before-after))
        crossings.set(next,prevTime+f*(ride.time-prevTime))
        next+=2
        before=distance()
      }else before=after
      prevTime=ride.time
    },
    finish(){
      ride.releaseListener=undefined
      if(pending)pending.result='unused'
      for(const row of trace){
        row.valley=crossings.get(row.arc)??null
        if(row.valley!=null)row.offset=row.input-row.valley
      }
      return trace
    }
  }
}
