/** Research-only SDG5. Both binary and JSON forms include all heads.
 * Malformed dimensions and unrecognized data must fail closed. */
import {checksum} from '../../../../src/music/integrity.ts'
import type {Compact} from '../quiet/response.ts'
import {ACOUSTIC} from './evidence.ts'
import {B} from './patch.ts'
export const sigmoid=(x:number)=>1/(1+Math.exp(-x))
function valid(ok:boolean){if(!ok)throw Error('Invalid drum model')}
type Vector=Float32Array|Float64Array
export function open({data,digest}:Compact){
 valid(typeof data==='string'&&data.length<=9912&&data.length%4===0)
 const source=atob(data),raw=Uint8Array.from(source,c=>c.charCodeAt(0))
 valid(source.slice(0,4)==='SDG5'&&btoa(source)===data&&checksum(raw)===digest)
 const view=new DataView(raw.buffer)
 const type=raw[4],flags=raw[5]
 valid(type<=2&&flags<=3)
 let at=6
 function floats(n:number){
    valid(at+4*n<=raw.length)
    const result=new Float64Array(n)
    for(let i=0;i<n;++i){
        const x=result[i]=view.getFloat32(at,true)
        at+=4
        valid(Number.isFinite(x)&&Math.abs(x)<10000)
    }
    return result
 }
 function header(extra=false){
    const act=raw[at++],depth=raw[at++]
    valid(act<3&&depth<=4&&(extra||depth>0))
    const units=Array.from(raw.subarray(at,at+depth))
    valid(units.length===depth&&units.every(x=>x>0&&x<=96))
    at+=depth
    return {act,units}
 }
 function layer(m:number,n:number){
    const start=at
    at+=m*n
    const scale=floats(n),bias=floats(n)
    valid(scale.every(s=>s>0))
    const weight=Float64Array.from({length:m*n},(_,i)=>view.getInt8(start+i)*scale[i%n])
    const out=new Float64Array(n)
    return {weight,bias,n,m,out}
 }
 function head(m:number,{act,units}:ReturnType<typeof header>){
    const blocks=[...units,3].map(n=>{const b=layer(m,n);m=n;return b})
    function evalHead(input:Vector){
       valid(input.length===blocks[0].m)
       let x:Vector=input
       for(let j=0;j<blocks.length;j++){
          const {out,bias,weight,m,n}=blocks[j]
          out.set(bias)
          let w=0
          for(let a=0;a<m;a++)for(let b=0;b<n;b++)out[b]+=x[a]*weight[w++]
          if(j<blocks.length-1)for(let k=0;k<n;k++){
             const v=out[k]
             out[k]=act===0?Math.tanh(v):act===1?Math.max(0,v):v*sigmoid(v)
          }
          x=out
       }
       return x
    }
    return evalHead
 }
 const config=header(),limit=ACOUSTIC+(type===1?24:0)
 const columns:number[]=[]
 for(let i=0;i<8*Math.ceil(limit/8);i++)if(raw[at+(i>>3)]&(1<<(i%8))){
    valid(i<limit);columns.push(i)
 }
 valid(columns.length>0)
 at+=Math.ceil(limit/8)
 function shapes(){
   const timed=raw[at++]
   const [threshold,prior]=floats(2)
   valid(timed<=1&&threshold>=.5&&threshold<=1&&prior>0&&prior<=12)
   const matrix=Float64Array.from(raw.subarray(at,at+15*B),x=>x/255)
   valid(matrix.length===15*B)
   at+=matrix.length
   for(let j=0;j<3;j++){
      const lo=j*5*B,hi=lo+5*B
      let q=1e-14
      for(let i=lo;i<hi;i++)q+=matrix[i]*matrix[i]
      valid(q>.75&&q<1.25)
      for(let i=lo;i<hi;i++)matrix[i]/=Math.sqrt(q)
   }
   return {timed:!!timed,threshold,prior,matrix}
 }
 function shared(){
   const m=raw[at++],n=raw[at++]
   valid((m===32||m===40)&&n>0&&n<=16)
   return layer(m,n)
 }
 const atoms=type===1?shapes():null
 const kernel=type===2?shared():null
 const width=columns.length+(kernel?.n??0)*B
 const first=head(width,config)
 function adjustment(){
    const skip=floats(1)[0],h=header(true)
    valid(raw[at++]===59&&skip>=0&&skip<=4)
    return {skip,net:head(59,h)}
 }
 const aux=flags&2?adjustment():null
 function coefficients(){
    const k=raw[at++]
    valid(k===1||k===3)
    const x=floats(7*k)
    valid(x.every(q=>Math.abs(q)<=12))
    return k===1?[x,x,x]:[x.subarray(0,7),x.subarray(7,14),x.subarray(14)]
 }
 const rules=flags&1?coefficients():null
 const scale=floats(6),cuts=Array.from(floats(3))
 valid(scale.every((v,i)=>i%2===0?v>0&&v<=12:Math.abs(v)<=18))
 valid(cuts.every(v=>v>0&&v<1)&&at===raw.length)
 return {bytes:raw.length,columns,first,aux,rules,kernel,atoms,width,scale,cuts}
}
export type Detector=ReturnType<typeof open>
