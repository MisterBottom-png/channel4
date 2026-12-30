/** Bind the original checkpoint bytes to their deployed interpretation.
 * A valid coefficient digest with a damaged threshold or different class
 * order must not silently change a ride. No annotation or recording IDs. */
import {checksum} from './integrity.ts'
const matches=(v:unknown,expected:string)=>checksum(new TextEncoder().encode(JSON.stringify(v)))===expected
export function hitPolicy({version,width,outputs,thresholds,digest}:{
    version:number;width:number;outputs:number;thresholds:number[];digest:string}){
  return matches([version,width,outputs,thresholds,digest],'59cf30a70a0cb6ef0f4b3d4f131ec3bb5952b2a86464d1de0d0cc08317c432bc')
}
export function legacyPolicy({version,width,threshold,labels,digest}:{
    version:number;width:number;threshold:number;labels:string[];digest:string}){
  return matches([version,width,threshold,labels,digest],'24b998470434030f77e454442186ca624b8cecfab5baac3856feab7e03928cf4')
}
export function harmonicPolicy(v:unknown){
  return matches(v,'56fb0132d8cb1c88d9c29a81988fc16dacadf1d7d8c8fcb9ea5d0124c5e3ccd9')
}
