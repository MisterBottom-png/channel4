/** Standalone T7 research format. The previous T6 data is the immutable
 * prefix. All further weights, scales, biases, column choices and decision
 * coefficients are stored in the same authenticated payload. */
import {checksum} from '../../../../../src/music/integrity.ts'
import type {Compact} from '../../quiet/response.ts'
import {load} from '../../triple/correction.ts'

const baseDigest='e84872621ad9e86418edfd675a9b66784f3f9d11ef200a3150d2cf7d0ff343fe'
const prefix=7434
const ids=[0,1,2]
const ok=(v:boolean)=>{if(!v)throw Error('Invalid offline correction')}
export type Policy={add:boolean;reject:boolean;gate:number;up:number;high:number;down:number;low:number}
export const odds=(v:number)=>Math.log((v+1e-8)/(1-v+1e-8))
export const clipped=(v:number)=>Math.min(14,Math.max(-14,odds(v)))
export const BASE=prefix
export function decode(model:Compact){
   const {data,digest}=model
   const size=JSON.stringify(model).length+1
   ok(size<=50000&&Object.keys(model).length===2&&typeof data==='string')
   const text=atob(data),raw=Uint8Array.from(text,c=>c.charCodeAt(0))
   ok(raw.length>=prefix+60&&btoa(text)===data&&checksum(raw)===digest)
   ok(checksum(raw.subarray(0,prefix))===baseDigest&&text.slice(prefix,prefix+2)==='T7')
   const anchor={data:btoa(text.slice(0,prefix)),digest:baseDigest}
   const t6=load(anchor)
   const view=new DataView(raw.buffer)
   let cursor=prefix+2,params=0,macs=0
   function byte(){return view.getUint8(cursor++)}
   function short(){cursor+=2;return view.getUint16(cursor-2,true)}
   function real(){
      cursor+=4
      const x=view.getFloat32(cursor-4,true)
      ok(Number.isFinite(x))
      return x
   }
   ok(byte()===1)
   const arch=byte(),active=byte(),wave=byte()
   ok(arch<=2&&active<8&&(arch===0)===(active===0)&&!(wave&~6))
   const policy:Policy[]=ids.map(k=>{
      const bits=byte(),gate=byte(),up=real(),high=real(),down=real(),low=real()
      const add=!!(bits&1),reject=!!(bits&2)
      ok(bits<4&&!!(active&(1<<k))===!!bits&&gate<=4)
      ok((add||!(gate||high||up))&&(reject||!(low||down)))
      return {add,reject,gate,up,high,down,low}
   })
   const used=new Set<number>()
   function columns(m:number){
      ok(m>0&&m<=512)
      const list=Array.from({length:m},()=>short())
      ok(new Set(list).size===m&&list.every(v=>v<996))
      for(const col of list)used.add(col)
      return list
   }
   function matrix(n:number,k:number,linear=false){
      ok(n>0&&n<=512&&k>0&&k<=192)
      const offset=cursor
      cursor+=n*k
      ok(cursor+8*k<=raw.length)
      const w=new Float64Array(n*k)
      const scales=Array.from({length:k},real)
      ok(scales.every(t=>t>0&&t<1e6))
      const bias=Float64Array.from({length:k},real)
      for(let j=0;j<w.length;j++)w[j]=view.getInt8(offset+j)*scales[j%k]
      params+=w.byteLength+2*bias.byteLength
      macs+=n*k
      const y=new Float64Array(k)
      return (x:Float64Array)=>{
         y.set(bias)
         for(let a=0,i=0;i<n;i++){
            const t=x[i]
            for(let u=0;u<k;u++)y[u]+=w[a++]*t
         }
         if(!linear)for(let j=0;j<k;j++)y[j]=Math.tanh(y[j])
         return y
      }
   }
   type Score=(f:Float32Array,p:Float64Array,at:number,result:Float64Array)=>void
   const paths:Score[]=[]
   if(arch===1)for(const k of ids)if(active&(1<<k)){
      const n=short(),a=byte(),b=byte(),skip=real()
      const cols=columns(n)
      const x=new Float64Array(n)
      const first=matrix(n,a),middle=b?matrix(a,b):null
      const last=matrix(b||a,1,true)
      paths.push((f,p,at,result)=>{
         for(let j=0;j<n;j++)x[j]=f[cols[j]]
         const h=first(x)
         result[k]=last(middle?middle(h):h)[0]+skip*clipped(p[at+k])
      })
   }
   if(arch===2){
      const n=short(),a=byte(),b=byte()
      const branch=ids.map(byte),temporal=byte(),skip=real()
      ok(temporal<=1&&n===(temporal?122:200)&&(branch.every(h=>h===0)||branch.every(h=>h>0)))
      const cols=columns(n)
      const x=new Float64Array(200),windows=new Float64Array(8)
      const projection=temporal?Array.from({length:39},()=>matrix(8,2)):[]
      if(temporal)for(let t=681;t<993;t++)used.add(t)
      const first=matrix(200,a),middle=b?matrix(a,b):null
      const last=branch[0]?null:matrix(b||a,3,true)
      const heads=last?[]:branch.map(h=>{
         const one=matrix(b||a,h),two=matrix(h,1,true)
         return (z:Float64Array)=>two(one(z))[0]
      })
      paths.push((f,p,at,result)=>{
         for(let j=0;j<n;j++)x[j]=f[cols[j]]
         for(let i=0;i<projection.length;i++){
            const from=681+Math.floor(i/13)*104+i%13
            for(let j=0;j<8;j++)windows[j]=f[from+j*13]
            x.set(projection[i](windows),n+i*2)
         }
         const h=first(x),v=middle?middle(h):h
         const y=last?last(v):null
         for(let k=0;k<3;k++)result[k]=(y?y[k]:heads[k](v))+skip*clipped(p[at+k])
      })
   }
   ok(cursor===raw.length)
   return {t6,policy,wave,arch,active,params,macs,size,bytes:raw.length,columns:[...used].sort((a,b)=>a-b),
      score(f:Float32Array,p:Float64Array,at:number,result:Float64Array){
         for(const fn of paths)fn(f,p,at,result)
      }}
}
export type Decoder=ReturnType<typeof decode>
