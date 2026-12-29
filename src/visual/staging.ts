import type { Chart } from '../analysis.ts'
import type { Course } from '../course.ts'
import { average, indexAt, peak } from '../music/curves.ts'
import { beatMix, lockAt } from '../music/timing.ts'
import { clamp, lerp, randomStream, smooth } from '../math.ts'
import type { World } from './world.ts'

/** Only schedule existing musical arrivals, using evidence on both sides.
 * A loud ending, a change to silence and a lone noisy transient cannot
 * become staged drops just because the section detector noticed a change. */
export function landmarks(c:Chart,course:Course,world:World){
  const rand=randomStream(world.seed^0x21c703)
  return c.sections.flatMap((section,i)=>{
    if(!section.launch)return []
    const cue=c.cues.find(q=>q.kind==='arrival'&&Math.abs(q.time-section.start)<.35)
    if(!cue)return []
    const t=cue.time
    const before=(a:Float32Array)=>average(a,t-2.19,t-.16)
    const after=(a:Float32Array)=>average(a,t,t+1.41)
    const energy=after(c.energy)
    const pressure=after(c.bass)
    const contrast=.67*(energy-before(c.energy))+.33*(pressure-before(c.bass))
    const entry=smooth(.087,.51,contrast)*smooth(.46,.79,energy)
    const attack=peak(c.onset,t,.105,.16)
    const certainty=beatMix(lockAt(c,t))
    const strong=c.tempo[indexAt(c.beats,t)]?.confidence??0
    const evidence=lerp(.54*attack+.46*peak(c.expression,t,.14,.21),.55*strong+.45*attack,certainty)
    const weight=clamp(.47*cue.strength+.27*section.novelty+.26*evidence)
    const drive=entry*(.48+.52*weight)
    if(drive<.13)return []
    const depth=81+rand()*25
    const x=course.worldPosition(t)+12+depth*.39
    return [{section:i,time:t,prepare:cue.prepare,weight,drive,contrast,depth,x,
      y:11.2+depth*.048+2.6*drive,coast:world.coast,seed:Math.floor(rand()*0x100000000)}]
  })
}
export type Landmark=ReturnType<typeof landmarks>[number]
export interface Direction {
  gather:number;release:number;age:number;strength:number
  x:number;y:number;z:number;turn:number;rise:number;frame:number
}
type Sequence={
  sections:{from:number;to:number;sharpness:number;height:number;melody:number}[]
  landmarks:Landmark[]
}

/** The light expands from a fixed position in the world. The visual
 * trajectory can be sampled at arbitrary times without crossing a trigger. */
export function direct(route:Sequence,index:number,t:number,reduced:boolean):Direction{
  const sections=route.sections
  const lead=(i:number)=>Math.min(.63,(sections[i].to-sections[i].from)*.26)
  const k=index+1<sections.length&&t>=sections[index+1].from-lead(index)?index+1:index
  const a=sections[Math.max(0,k-1)],b=sections[k]
  const mix=smooth(b.from-lead(Math.max(0,k-1)),b.from+Math.min(3.21,(b.to-b.from)*.51),t)
  const shape=lerp(a.sharpness,b.sharpness,mix)
  const tone=lerp(a.melody,b.melody,mix)
  const height=lerp(a.height,b.height,mix)
  const result={gather:0,release:0,age:0,strength:0,x:0,y:0,z:-100,turn:0,rise:0,frame:0}
  if(reduced)return result
  for(const cue of route.landmarks){
    if(t<cue.prepare||t>=cue.time+2.3)continue
    const age=t-cue.time
    result.gather=cue.drive*smooth(cue.prepare,cue.time-.08,t)*(1-smooth(-.06,.36,age))
    result.release=cue.drive*smooth(-.12,0,age)*(1-smooth(.03,1.43,age))
    result.strength=cue.drive*smooth(-.1,0,age)*(1-smooth(.68,2.1,age))
    result.age=Math.max(0,age)
    result.x=cue.x
    result.y=cue.y
    result.z=-cue.depth
    break
  }
  result.turn=clamp(.084*(shape-.44)+.058*tone+.022*result.gather,-.058,.058)
  result.rise=clamp(.028*(height-1)-.023*tone-.018*result.gather,-.025,.024)
  result.frame=clamp(1.13*(height-1)+1.12*result.gather+.57*result.release,-.55,1.7)
  return result
}
