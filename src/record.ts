import type { Course } from './course.ts'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { BEST_KEY } from './scoring.ts'

/** One wallet per frozen set of opportunities. Hash the inputs used by the
 * judge, including the actual moving surface and recharge grid. No track,
 * player, device, model-worker count, cache status or visual identifiers.
 * Keep only a digest when a score is saved. */
export function courseKey(course:Course){
  const c=course.chart
  const hash=sha256.create()
  const buffer=new Uint8Array(4096),view=new DataView(buffer.buffer)
  let used=0
  function add(value:number){
    if(used===buffer.length){hash.update(buffer);used=0}
    view.setFloat64(used,value,true)
    used+=8
  }
  function block(v:Float32Array){
    add(v.length)
    for(const n of v)add(n)
  }
  const hearing=c.listening
  add(4) // score and motion rules
  add(c.duration)
  add(Number(c.tracking.neural))
  add(Number(hearing?.layers.detail==='shared'))
  add(Number(hearing?.layers.parts?.profile==='temporal'))
  add(Number(hearing?.story.model==='context'))
  add(Number(!!hearing?.story.association))
  add(Number(c.pulseConfidence===0))
  add(c.plan?.smoothing??0)
  add(Number(!!c.plan?.audit?.fallback))
  block(c.beats)
  block(c.beatWeight)
  block(course.tide.speeds)
  add(course.arcs.length)
  for(const a of course.arcs){
    add(a.start);add(a.end);add(a.x);add(a.y)
    add(a.dx);add(a.dy);add(a.skew)
  }
  for(const v of course.motionParameters())add(v)
  add(course.lifts.length)
  for(const a of course.lifts){add(a.time);add(a.from);add(a.arc)}
  hash.update(buffer.subarray(0,used))
  return BEST_KEY+bytesToHex(hash.digest())
}

type Read=(key:string)=>string|null
type Write=(key:string,value:string)=>void
function value(read:Read,key:string){
  const x=Number(read(key))
  return Number.isSafeInteger(x)&&x>0?x:0
}
function current(read:Read,index:number){
  const key=read(BEST_KEY+'last.'+index)
  return key?.startsWith(BEST_KEY)&&/^[a-f0-9]{64}$/.test(key.slice(BEST_KEY.length))?value(read,key):0
}

/** The library points to the last completed built-in course. Historical
 * records retain their original keys, and cannot set a new chart's best. */
export function libraryRecord(read:Read,index:number){
  const latest=current(read,index)
  if(latest)return {best:latest,old:false}
  return {best:value(read,'best.v3.track'+index)||value(read,'best.track'+index),old:true}
}
export function recordScore(read:Read,save:Write,course:Course,score:number,
  track:{id:string;local:boolean;index:number}){
  const key=courseKey(course)
  const saved=value(read,key)
  const record=Math.max(saved,score)
  if(score>saved)save(key,String(record))
  if(!track.local&&record>0)save(BEST_KEY+'last.'+track.index,key)
  const legacy=value(read,'best.v3.'+track.id)
  const previous=value(read,'best.'+track.id)
  return {saved,record,legacy,previous}
}
