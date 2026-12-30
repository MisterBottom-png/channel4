/** Candidate risk calibration. One classifier, two stored float32 slopes.
 * SDQ4 stays readable unchanged. No trial length, clock, metadata or beat.
 * Scores stay independent for coincident drum classes. */
import {checksum} from '../../../../src/music/integrity.ts'
import {classify,type OnsetInput} from '../../../../src/music/transients.ts'
import {attachCompact,type Compact} from './response.ts'

const limit=(z:number)=>Math.max(0,Math.min(1,z))
const check=(v:boolean)=>{if(!v)throw Error('Invalid drum detector')}
function attenuation(v:Float32Array,bed:number,ring:number){
    let before=0,after=0
    for(let i=0;i<5;i++){
       before+=v[307+i]
       after+=v[325+i]
    }
    const a=limit((.895-before/5)*2.2)
    const b=limit((after/5-.22)*2.8)
    return Math.exp(a*bed+b*ring)
}

export function attachFair(wire:Compact){
 const {data,digest}=wire
 check(typeof data==='string'&&data.length<=9904&&data.length%4===0)
 const source=atob(data)
 if(source.slice(0,4)==='SDQ4')return attachCompact(wire)
 const bytes=Uint8Array.from(source,c=>c.charCodeAt(0))
 check(bytes.length>=150&&source.slice(0,4)==='SDQ5'&&bytes[5]===1&&btoa(source)===data)
 check(checksum(bytes)===digest)
 const end=bytes.length-8
 const state=new DataView(bytes.buffer)
 const bed=state.getFloat32(end,true),ring=state.getFloat32(end+4,true)
 check(bed>=0&&bed<=4&&ring>=0&&ring<=4)
 const prior=bytes.subarray(0,end)
 prior[3]=52 // The common classifier body is encoded as SDQ4.
 const model=attachCompact({data:btoa(String.fromCharCode(...prior)),digest:checksum(prior)})
 const {cuts,columns}=model
 return {cuts,columns,bytes:bytes.length,
    infer(inputs:OnsetInput[],duration:number,trace?:(v:number[])=>void){
       // Read unsuppressed scores from the frozen decoder. Its preliminary
       // class decisions are discarded. No second classifier or filtering of
       // eligible proposals. Correction is subtraction in log-odds space.
       const z=new Float64Array(3*inputs.length)
       let n=0
       model.infer(inputs,duration,p=>{
          const g=attenuation(inputs[n].values,bed,ring)
          for(let k=0;k<3;k++)z[3*n+k]=p[k]/(p[k]+(1-p[k])*g)
          n++
       })
       check(n===inputs.length)
       let i=0
       const y=[0,0,0]
       return classify(inputs,duration,()=>{
          for(let k=0;k<3;k++)y[k]=z[i++]
          trace?.(y)
          return y
       },cuts)
    }}
}
