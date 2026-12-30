/** Keep the forecast from moving a strong contact when trying to
 * rescue a missed one. Use the same timestamp subtraction as the
 * production peak picker. Include every qualifying proposal, even
 * if a later candidate would replace it in suppression. */
import type {OnsetInput} from '../../../../src/music/transients.ts'
const gaps=[.070,.040,.026]
export function covered(inputs:OnsetInput[],p:Float64Array,cuts:ArrayLike<number>,mode:number,upperOnly=false){
 const result=new Uint8Array(inputs.length*3)
 if(!mode)return result
 for(let k=upperOnly?1:0;k<3;k++){
    let left=-Infinity,right=Infinity
    for(let i=0;i<inputs.length;i++){
       const t=inputs[i].frame/200
       const j=3*i+k
       if(p[j]>=cuts[k]){
          left=t
          result[j]=1
       }else if(mode===2&&t-left<gaps[k])result[j]=1
    }
    if(mode===2)for(let i=inputs.length-1;i>=0;i--){
       const t=inputs[i].frame/200
       const j=3*i+k
       if(p[j]>=cuts[k])right=t
       else if(right-t<gaps[k])result[j]=1
    }
 }
 return result
}
