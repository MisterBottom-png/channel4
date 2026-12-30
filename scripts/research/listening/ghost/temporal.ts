import type {OnsetInput} from '../../../../src/music/transients.ts'
import type {Detector} from './binary.ts'
import {B,PLANE} from './patch.ts'
type Kernel=NonNullable<Detector['kernel']>

/** Compute forward and reverse context without retaining the high-rate
 * waveform or every time slice. Only one peak per band and onset. */
export function localPeaks(inputs:OnsetInput[],write:(frame:number,out:Float32Array)=>void){
 const raw=new Float32Array(3*PLANE)
 const x=new Float32Array(inputs.length*B)
 for(let i=0;i<inputs.length;i++){
    write(inputs[i].frame,raw)
    for(let k=0;k<B;k++)x[i*B+k]=Math.max(raw[k+2*B],raw[k+3*B],raw[k+4*B])
 }
 const out=new Float32Array(x.length)
 for(const dir of [1,-1]){
    const state=new Float64Array(B)
    for(let s=0;s<inputs.length;s++){
       const i=dir===1?s:inputs.length-1-s
       const decay=s===0?0:Math.exp(-Math.abs(inputs[i].frame-inputs[i-dir].frame)/194)
       for(let k=0;k<B;k++){
          const a=i*B+k
          state[k]=Math.max(state[k]*decay,x[a])
          out[a]=Math.max(out[a],state[k])
       }
    }
 }
 return out
}
export function temporal({m,n,weight,bias,out}:Kernel){
 const taps=new Float32Array(m)
 return (z:Float32Array,ref:Float32Array|null,i:number,v:Float64Array,at:number)=>{
   let total=0
   for(let j=0;j<PLANE;j++)total+=z[j]*z[j]
   const energy=Math.sqrt(.125*total+1e-14)
   const eps=.0006*energy+1e-7
   for(let k=0;k<B;k++){
      let mean=0
      for(let j=0;j<8;j++)mean+=z[j*B+k]
      mean/=8
      for(let j=0;j<8;j++){
          const p=j*B+k,a=z[p]
          const scale=a+mean+eps
          taps[j]=Math.sqrt(a/(energy+eps))
          taps[8+j]=(a-mean)/scale
          taps[16+j]=z[PLANE+p]/scale
          taps[24+j]=z[PLANE*2+p]/scale
          if(ref)taps[32+j]=a/(a+ref[i*B+k]+eps)
      }
      out.set(bias)
      for(let j=0;j<m;j++)for(let u=0;u<n;u++)out[u]+=taps[j]*weight[j*n+u]
      for(let u=0;u<n;u++)v[at++]=Math.tanh(out[u])
   }
 }
}
