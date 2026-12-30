/** Candidate counterfactual, independently gated from the working detector.
 * Exactly one coefficient representation and one accumulator order in
 * the offline worker and the evaluation harness. */
import {checksum,parameters} from './integrity.ts'
import {SHAPE} from './hit-shape.ts'

export interface HitResponse {
   head:{inputs:number[];hidden:number;precision:string;bytes:number;digest:string;coefficients:string}
   curve:number[][]
   cuts:number[]
}

export function responseWeights(net:HitResponse['head']){
 const {inputs,precision,hidden:h}=net
 const m=inputs.length
 if(!Number.isInteger(h)||h<1||h>96||m<1||m>SHAPE||
    !inputs.every((v,j)=>Number.isInteger(v)&&v>=0&&v<SHAPE&&(!j||v>inputs[j-1])))
   throw Error('Bad attack model dimensions')
 const len=(m+1)*h+(h+1)*3
 const n=precision==='i8'?(m+8)*h+(h+8)*3:precision==='f16'?len*2:precision==='f32'?len*4:0
 if(!n||net.bytes!==n||net.coefficients.length!==4*Math.ceil(n/3))
   throw Error('Bad attack model size')
 if(precision==='f16')return parameters(net.coefficients,net.digest,len)
 const raw=Uint8Array.from(atob(net.coefficients),x=>x.charCodeAt(0))
 if(raw.length!==n||checksum(raw)!==net.digest)throw Error('Damaged attack head')
 const values=new DataView(raw.buffer)
 const w=new Float64Array(len)
 if(precision==='i8'){
   let offset=0,i=0
   for(const [a,b] of [[m,h],[h,3]]){
     const u=offset+a*b
     for(let j=0;j<a*b;j++)w[i++]=values.getInt8(offset+j)*values.getFloat32(u+4*(j%b),true)
     for(let j=0;j<b;j++)w[i++]=values.getFloat32(u+4*(b+j),true)
     offset=u+8*b
   }
 }else for(let i=0;i<len;i++)w[i]=values.getFloat32(4*i,true)
 if(!w.every(Number.isFinite))throw Error('Nonfinite attack coefficient')
 return w
}
export function attachResponse({head,curve,cuts}:HitResponse){
 const w=responseWeights(head)
 const {inputs,hidden:h}=head
 if(curve.length!==3||!curve.every(v=>v.length===2&&Number.isFinite(v[0])&&v[0]>0&&Number.isFinite(v[1]))||
    cuts.length!==3||!cuts.every(t=>t>0&&t<1))throw Error('Invalid attack operating point')
 const m=inputs.length,at=m*h,o=at+h
 const buf=new Float64Array(h)
 return (x:Float32Array)=>{
    if(x.length!==SHAPE)throw Error('Missing local context')
    for(let i=0;i<h;i++)buf[i]=w[at+i]
    for(let j=0;j<m;j++){
       const v=x[inputs[j]]
       for(let i=0;i<h;i++)buf[i]+=v*w[j*h+i]
    }
    for(let i=0;i<h;i++)buf[i]=Math.tanh(buf[i])
    const out=[0,0,0]
    for(let k=0;k<3;k++){
       let s=w[o+h*3+k]
       for(let j=0;j<h;j++)s+=buf[j]*w[o+j*3+k]
       out[k]=1/(1+Math.exp(-(s*curve[k][0]+curve[k][1])))
    }
    return out
 }
}
