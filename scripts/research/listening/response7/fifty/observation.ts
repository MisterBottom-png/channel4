/** Reuse the exact T6 pass. Collect only selected slow features while
 * the original spectral window and pitch measurements are alive.
 * No second FFT, audio decode, proposal pass or reconstructed timeline.
 */
import type {OnsetInput} from '../../../../../src/music/transients.ts'
import type {BottomReader} from '../../triple/low-pitch.ts'
import {bands,local as context} from '../../triple/bands.ts'
import {colour} from '../../triple/colour.ts'
import {load} from '../../triple/correction.ts'
import type {Signal} from '../types.ts'
const kinds=['impact','strike','tick'] as const
const ok=(condition:boolean)=>{if(!condition)throw Error('Inconsistent offline audio observations')}
type Read=()=>{write:(frame:number,out:Float32Array)=>void}
type Audio={left:Float32Array;right:Float32Array;pcm:Float32Array}
export function archive(t6:ReturnType<typeof load>,columns:number[],list:OnsetInput[],duration:number,
                        read:Read,bottom:BottomReader,audio?:Audio){
   const n=list.length
   ok(t6.pitchBank&&columns.every(j=>Number.isInteger(j)&&j>=0&&j<996))
   const selected=[...new Set(columns)].filter(j=>j>=380&&j<993).sort((a,b)=>a-b)
   const pitch=selected.filter(j=>j>=553&&j<617)
   const rest=selected.filter(j=>j<553||j>=617)
   const used=pitch.concat(rest)
   const extended=selected.some(j=>j>=681)
   const shade=selected.some(j=>j>=617&&j<681)
   const side=selected.some(j=>j<553)
   const neighbours=columns.some(j=>j>=361&&j<380)
   const width=selected.length
   // The fallback path takes over if a correction would exceed 64 MiB
   // of additional retained spectral features on an unusually long file.
   ok(width*n<=16777216)
   const table=new Float32Array(n*width)
   const scores=new Float64Array(3*n)
   const accepted=new Uint8Array(3*n)
   const frames=Int32Array.from(list,v=>v.frame)
   const f=new Float32Array(996),z=f.subarray(361,553)
   const observe=bands(),light=colour()
   const measure=read()
   let i=0,u=0,pos=0
   function register(frame:number,v:Float32Array){
      ok(frame===list[i].frame)
      measure.write(frame,v)
      if(side)observe(v,list[i].values,z)
      if(shade)light(v,f,617)
      if(extended)for(let a=0;a<312;a+=104){
         let sum=0
         for(let j=a;j<a+104;j++)sum+=v[j]
         const mean=sum/104
         for(let j=a;j<a+104;j++)f[681+j]=2*v[j]/(v[j]+mean+1e-8)-1
      }
      const offset=i*width+pitch.length
      for(let j=0;j<rest.length;j++)table[offset+j]=f[rest[j]]
      i++
   }
   function low(frame:number,v:Float32Array,at=0){
      bottom(frame,v,at)
      ok(frame===list[u].frame)
      for(let j=0;j<pitch.length;j++)table[u*width+j]=v[at+pitch[j]-553]
      u++
   }
   const hits=t6.infer(list,duration,()=>({write:register}),p=>{scores.set(p,pos);pos+=3},low)
   ok(i===n&&u===n&&pos===n*3)
   let h=0
   for(const event of hits){
      while(h<n&&frames[h]/200<event.peak)h++
      const k=kinds.indexOf(event.kind)
      ok(k>=0&&h<n&&frames[h]/200===event.peak&&!accepted[h*3+k])
      accepted[h*3+k]=1
   }
   const empty=new Float32Array(0)
   const {pcm,left,right}=audio??{pcm:empty,left:empty,right:empty}
   const signal:Signal={pcm,left,right,frames,scores,cuts:t6.cuts.slice(),accepted}
   function reader(){
      const fill=neighbours?context(list,scores):null
      let previous=-1
      return (index:number)=>{
         if(fill){
            ok(index>=previous)
            fill(index,z)
            previous=index
         }
         f.set(list[index].values)
         for(let j=0;j<3;j++)f[993+j]=scores[3*index+j]
         for(let j=0;j<width;j++)f[used[j]]=table[index*width+j]
         return f
      }
   }
   return {hits,reader,signal,inputs:list,duration,retained:table.byteLength}
}
export type Observation=ReturnType<typeof archive>
