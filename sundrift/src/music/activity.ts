import { clamp, smooth } from '../math.ts'
import { blur, percentile } from './curves.ts'
import { TONE_HZ, type Line } from './voices.ts'
import type { Peaks } from './peaks.ts'

export interface LineSpan {
  start:number;attack:number;end:number;support:number
  continuity:number;movement:number;modulation:number
}
export type Activity={
  hz:25;origin:0
  /** A sustained pitched line, never a speaker or a named instrument. */
  on:Float32Array;sustain:Float32Array;end:Float32Array
  spans:LineSpan[]
}

export function lineLevel(p:Peaks,x:Line){
  // Separate envelope changes of a sustained bass candidate from the
  // full low-frequency energy (which may also contain a kick).
  const a=new Float32Array(p.tone.length)
  const count=p.pitch.length/p.tone.length
  for(let i=0;i<a.length;i++){
    if(!x.pitch[i])continue
    for(let k=i*count;k<(i+1)*count;k++)if(Math.abs(x.pitch[i]-p.pitch[k])<.0001){
      a[i]=Math.sqrt(p.magnitude[k])*x.presence[i];break
    }
  }
  const ref=Math.max(.006,percentile(a,.98))
  for(let i=0;i<a.length;i++)a[i]=clamp(a[i]/ref)
  return a
}

export function activity(line:Line,level:Float32Array,duration:number):Activity{
  const {pitch,presence}=line
  const on=new Float32Array(pitch.length),end=on.slice(),still=on.slice()
  const n=on.length
  let floor=0
  for(let i=0;i<n;i++){
    const x=pitch[i],prev=pitch[i-1]
    if(x){
      const delta=prev?Math.abs(x-prev):12
      const attack=Math.max(0,level[i]-floor)
      on[i]=clamp(.43*smooth(.52,3.8,delta)+1.55*attack)*presence[i]
      still[i]=presence[i]*(1-.68*smooth(1.2,5,delta))*smooth(.015,.16,level[i])
    }
    floor+=(level[i]-floor)*(level[i]>floor?.6:.18)
    end[i]=presence[i]*smooth(.2,.72,level[i]-(level[i+3]||0))
  }
  const sustain=blur(still,3),spans:LineSpan[]=[]
  // Bridge at most 120 ms of weak evidence. Separate neighboring lead
  // phrases at longer breaths, even under uninterrupted accompaniment.
  for(let i=0;i<n;){
    if(!pitch[i]||sustain[i]<.36){i++;continue}
    const a=i
    let last=i,hit=0,steps=0,attack=a,voiced=0,travel=0,turns=0,previous=0
    while(i<n&&i<=last+3){
      if(pitch[i]&&sustain[i]>.25){
        last=i;hit+=sustain[i];voiced++
        if(i<a+6&&on[i]>on[attack])attack=i
        if(i>a&&pitch[i-1]){
          const d=pitch[i]-pitch[i-1]
          steps+=Number(Math.abs(d)<.9)
          travel+=Math.min(3,Math.abs(d))
          if(Math.abs(d)>.046&&Math.abs(d)<.68){
            if(previous*d<0)turns++
            previous=d
          }else if(Math.abs(d)>=.68)previous=0
        }
      }
      i++
    }
    const length=last-a+1
    if(length<9||voiced<length*.67)continue
    const support=clamp(hit/length)
    end[last]=Math.max(end[last],support)
    spans.push({start:a/TONE_HZ,attack:attack/TONE_HZ,end:Math.min(duration,(last+1)/TONE_HZ),support,
      continuity:steps/(length-1),movement:travel/length,modulation:turns/length})
  }
  return {hz:TONE_HZ,origin:0,on,sustain,end,spans}
}
