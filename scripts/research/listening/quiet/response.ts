/** Candidate-only decoder. INT8 matrices on disk, double accumulator, no
 * platform-native vectors, download, worker pool or external inference. */
import {checksum} from '../../../../src/music/integrity.ts'
import {classify,type OnsetInput} from '../../../../src/music/transients.ts'
import {FIELDS} from './fields.ts'

export type Compact={data:string;digest:string}
const valid=(ok:boolean)=>{if(!ok)throw Error('Invalid drum detector')}
const sigmoid=(z:number)=>1/(1+Math.exp(-z))
type Inputs=ReturnType<typeof contextualize>
function contextualize(hits:OnsetInput[],run:(x:Float32Array)=>Float64Array,scaling:number[]){
 const z=new Float64Array(hits.length*3)
 const p=new Float64Array(z.length)
 for(let i=0;i<hits.length;i++){
    const u=run(hits[i].values)
    for(let k=0;k<3;k++){
       const s=z[3*i+k]=Math.min(8,Math.max(-8,u[k]*scaling[2*k]+scaling[2*k+1]))
       p[3*i+k]=sigmoid(s)
    }
 }
 let left=0,right=0
 const v=new Float32Array(30)
 function at(i:number){
    const t=hits[i].frame
    while(left<i&&t-hits[left].frame>196)left++
    while(right<hits.length&&hits[right].frame-t<=196)right++
    v.fill(0)
    for(let k=0;k<3;k++){
       v[k]=z[3*i+k]/8
       v[k+3]=p[3*i+k]
    }
    let count=0
    for(let j=left;j<right;j++){
       if(i===j)continue
       const d=Math.abs(t-hits[j].frame)
       const r=d<4?6:(d<13?9:d<64?15:21)+(j<i?0:3)
       for(let k=0;k<3;k++)v[r+k]=Math.max(v[r+k],p[3*j+k])
       if(d>=13){
         count++
         for(let k=0;k<3;k++)v[27+k]+=p[3*j+k]
       }
    }
    if(count)for(let k=0;k<3;k++)v[27+k]/=count
    return v
 }
 return {z,at}
}
export function attachCompact({data,digest}:Compact){
 valid(typeof data==='string'&&data.length<=9904&&data.length%4===0)
 const raw=Uint8Array.from(atob(data),s=>s.charCodeAt(0))
 valid(checksum(raw)===digest&&btoa(atob(data))===data)
 valid(String.fromCharCode(...raw.subarray(0,4))==='SDQ4'&&raw[4]===0)
 const reader=new DataView(raw.buffer)
 const count=raw[5]
 valid(count===1||count===2)
 let at=6
 function floats(n:number){
    const values=Array.from({length:n},()=>{at+=4;return reader.getFloat32(at-4,true)})
    valid(values.every(x=>Number.isFinite(x)&&Math.abs(x)<10000))
    return values
 }
 function decoder(extra=0){
    const act=raw[at++],depth=raw[at++]
    valid(act<=2&&depth>0&&depth<=4)
    const hidden=Array.from(raw.subarray(at,at+depth))
    valid(hidden.length===depth&&hidden.every(h=>h>0&&h<=96))
    at+=depth
    const columns:number[]=[]
    for(let j=0;j<Math.ceil(FIELDS/8)*8;j++)if(raw[at+(j>>3)]&(1<<(j&7)))columns.push(j)
    valid(columns.length>0&&columns.at(-1)!<FIELDS)
    at+=Math.ceil(FIELDS/8)
    let m=columns.length+extra
    const x0=new Float64Array(m)
    const blocks=[...hidden,3].map(n=>{
       const bytes=m*n
       valid(at+bytes+8*n<=raw.length)
       const start=at
       at+=bytes
       const scales=floats(n),bias=floats(n)
       valid(scales.every(s=>s>0))
       const w=Float64Array.from({length:bytes},(_,j)=>reader.getInt8(start+j)*scales[j%n])
       const y=new Float64Array(n)
       m=n
       return {bias,w,y}
    })
    function run(features:Float32Array,side?:Float32Array){
       valid(features.length===FIELDS&&(side?.length??0)===extra)
       let x=x0
       for(let i=0;i<columns.length;i++)x[i]=features[columns[i]]
       if(side)x.set(side,columns.length)
       for(let n=0;n<blocks.length;n++){
          const {w,y,bias}=blocks[n]
          y.set(bias)
          let a=0
          for(let j=0;j<x.length;j++)for(let i=0;i<y.length;i++)y[i]+=x[j]*w[a++]
          if(n<depth)for(let i=0;i<y.length;i++){
             const u=y[i]
             y[i]=act===0?Math.tanh(u):act===1?Math.max(0,u):u*sigmoid(u)
          }
          x=y
       }
       return x
    }
    return {columns,run,hidden,act}
 }
 function curve(){
    const a=floats(6)
    valid([0,2,4].every(k=>a[k]>0&&a[k]<=6))
    return a
 }
 const primary=decoder(),first=curve()
 const skip=count===2?floats(1)[0]:0
 const context=count===2?raw[at++]:0
 valid(skip>=0&&skip<=2&&(context===0||context===1))
 const refinement=count===2?decoder(context*30):null
 const scale=refinement?curve():first
 const cuts=floats(3)
 valid(at===raw.length&&cuts.every(w=>w>0&&w<1))
 return {cuts,columns:[...new Set([...primary.columns,...refinement?.columns??[]])],bytes:raw.length,
    infer(inputs:OnsetInput[],seconds:number,trace?:(v:number[])=>void){
       const prior:Inputs|null=refinement?contextualize(inputs,primary.run,first):null
       let i=0
       const out=[0,0,0]
       return classify(inputs,seconds,values=>{
          const z=refinement&&prior?refinement.run(values,context?prior.at(i):undefined):primary.run(values)
          for(let k=0;k<3;k++){
             const v=z[k]+(prior?skip*prior.z[3*i+k]:0)
             out[k]=sigmoid(v*scale[2*k]+scale[2*k+1])
             valid(Number.isFinite(out[k]))
          }
          i++
          trace?.(out)
          return out
       },cuts)
    }}
}
