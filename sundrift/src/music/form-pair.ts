/** Structure evidence is allowed to support phrasing and material changes.
 * This module never reads a beat grid, genre, time signature or song ID. */
import {checksum} from './integrity.ts'
import {stage} from './pass.ts'
import {descriptorSteps,WIDTH,EXTRA} from './form-input.ts'
import {extended} from './form-context.ts'
import {detailSteps,DETAIL} from './form-detail.ts'
import {intervalSteps} from './form-intervals.ts'
import {unpack,hierarchySteps,type PackedHierarchy} from './structure-net.ts'

const core=WIDTH+EXTRA
interface PackedPair {
  version:number
  primary:PackedHierarchy
  secondary?:PackedHierarchy
  mix:number
  method:string
  cutoff:number
  amount:number
  digest:string
}
export function identifyForm({version,primary,secondary,mix,method,cutoff,amount}:Omit<PackedPair,'digest'>){
  const key=[version,primary.digest,secondary?.digest??null,mix,method,cutoff,amount]
  return checksum(new TextEncoder().encode(JSON.stringify(key)))
}
export function openForm(packed:PackedPair,program?:{program:string;kernel:string}){
  const {version,primary,secondary,mix,method,cutoff,amount,digest}=packed
  if(version!==1||identifyForm(packed)!==digest||primary.width!==core+DETAIL||
    (secondary?secondary.width!==core||!(mix>0&&mix<1):mix!==0)||
    (method!=='coherent'&&method!=='analog')||!(cutoff>.1&&cutoff<.98)||!(amount>=0&&amount<=.5))
    throw Error('Invalid structural model settings')
  const head=unpack(primary,program)
  const aux=secondary?unpack(secondary):null
  // Only one signed matrix is evaluated at a time. Share its fixed arena
  // across both predictions. No tensor persists after the current song.
  if(aux){aux.simd=head.simd;aux.mul=head.mul}
  return {head,aux,mix,method:method as 'coherent'|'analog',cutoff,amount}
}
export function appendDetails(features:Float32Array,other:Float32Array,width=DETAIL){
  const n=other.length/width
  if(!Number.isInteger(n)||features.length!==n*core)throw Error('Mismatched structural frame counts')
  const stride=core+width
  const result=new Float32Array(n*stride)
  for(let i=0;i<n;i++){
    result.set(features.subarray(i*core,i*core+core),i*stride)
    result.set(other.subarray(i*width,i*width+width),i*stride+core)
  }
  return result
}
export type FormPair=ReturnType<typeof openForm>
export function* formPairSteps(chroma:Float32Array,rate:number,net:FormPair){
  const {head,aux,mix,method,cutoff,amount}=net
  const {features,extra}=yield* stage(descriptorSteps(chroma,rate,true),0,.41)
  const base=extended(features,extra)
  const detail=yield* stage(detailSteps(chroma,rate),.41,.53)
  const {p,roles}=yield* stage(hierarchySteps(head,appendDetails(base,detail),'int8',128,false),.53,aux?.77:.91)
  if(aux){
    const q=yield* stage(hierarchySteps(aux,base,'int8',128,false),.77,.91)
    for(let i=0;i<p.length;i++)p[i]=p[i]*(1-mix)+q.p[i]*mix
    for(let i=0;i<roles.length;i++)roles[i]=roles[i]*(1-mix)+q.roles[i]*mix
  }
  const borders=yield* stage(intervalSteps(p,roles,chroma,rate,cutoff,amount,method),.91,1)
  return {p,roles,borders}
}
