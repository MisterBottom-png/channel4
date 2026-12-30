/** A 3-source active-set fit. Compare the full optimum to each reduced
 * model. The ordered patch is 5 slices across 13 bands, never a stem. */
import {B,PLANE} from './patch.ts'
import type {Detector} from './binary.ts'
import type {OnsetInput} from '../../../../src/music/transients.ts'
const L=5*B
type Vector=Float32Array|Float64Array
function normalize(a:Vector){
 let q=1e-14
 for(let j=0;j<a.length;j++)q+=a[j]*a[j]
 const f=1/Math.sqrt(q)
 for(let j=0;j<a.length;j++)a[j]*=f
}
function shape(src:Vector,at:number,timed:boolean,out:Float64Array){
 if(timed)for(let i=0;i<L;i++)out[i]=src[at+i]
 else{
    out.fill(0)
    for(let i=0;i<L;i++)out[i%B]+=src[at+i]
 }
 normalize(out)
}
export function signature(){
 const raw=new Float64Array(L)
 return (z:Float32Array,dest:Float32Array,at:number)=>{
    for(let k=0;k<B;k++){
       const before=.34*(.51*z[k]+.49*z[k+PLANE])+.66*(.51*z[k+B]+.49*z[k+B+PLANE])
       const prior=.42*z[k+2*PLANE]+.58*z[k+2*PLANE+B]
       for(let j=0;j<5;j++){
          const i=(j+2)*B+k
          const a=Math.max(0,.51*z[i]+.49*z[i+PLANE]-before)
          const b=Math.max(0,z[i+2*PLANE]-prior)
          raw[j*B+k]=Math.sqrt(.6*a+.4*b)
       }
    }
    normalize(raw)
    dest.set(raw,at)
 }
}
function solver(){
 const x=new Float64Array(3),coeff=new Float64Array(3),alt=new Float64Array(3)
 return (p:Float64Array,g:Float64Array,out:Float32Array)=>{
    let best=0
    coeff.fill(0);alt.fill(0)
    for(let mask=1;mask<8;mask++){
       x.fill(0)
       const a=mask&1?0:mask&2?1:2
       const b=mask&4?2:mask&2?1:0
       if(a===b)x[a]=p[a]/g[4*a]
       else{
          const d=g[4*a]*g[4*b]-g[3*a+b]**2
          x[a]=(p[a]*g[4*b]-p[b]*g[3*a+b])/d
          x[b]=(p[b]*g[4*a]-p[a]*g[3*a+b])/d
          if(mask===7){
             const t=(g[1]*g[8]-g[5]*g[2])/d
             const u=(g[5]*g[0]-g[1]*g[2])/d
             x[1]=(p[1]-g[1]*x[0]-g[5]*x[2])/(g[4]-g[1]*t-g[5]*u)
             x[0]-=t*x[1];x[2]-=u*x[1]
          }
       }
       if(x[0]<0||x[1]<0||x[2]<0)continue
       const value=p[0]*x[0]+p[1]*x[1]+p[2]*x[2]
       if(value>best){best=value;coeff.set(x)}
       for(let k=0;k<3;k++)if(!(mask&(1<<k)))alt[k]=Math.max(alt[k],value)
    }
    for(let k=0;k<3;k++){
       const improvement=Math.max(0,best-alt[k])
       out[k]=p[k];out[k+3]=coeff[k];out[k+6]=Math.sqrt(improvement)
       out[k+9]=Math.sqrt(improvement/Math.max(.04,1-alt[k]))
    }
 }
}
export function dictionary(model:NonNullable<Detector['atoms']>,inputs:OnsetInput[],data:Float32Array,evidence?:Float64Array){
 const {threshold,prior,timed,matrix}=model
 const basis=Array.from({length:3},()=>new Float64Array(L))
 const updated=basis.map(()=>new Float64Array(L))
 const test=new Float64Array(L),norm=solver()
 const p=new Float64Array(3),gram=new Float64Array(9)
 const out=new Float32Array(24)
 const supports=Array.from({length:3},()=>[] as {frame:number;weight:number;values:Float64Array}[])
 for(let k=0;k<3;k++){
    shape(matrix,k*L,timed,basis[k])
    if(!evidence)continue
    for(let m=0;m<12;m++){
       let top=threshold,pick=-1
       for(let i=0;i<inputs.length;i++){
          const s=evidence[3*i+k]
          if(s<=top||s-Math.max(evidence[3*i+(k+1)%3],evidence[3*i+(k+2)%3])<.24)continue
          if(supports[k].some(t=>Math.abs(t.frame-inputs[i].frame)<18))continue
          top=s;pick=i
       }
       if(pick<0)break
       const values=new Float64Array(L)
       shape(data,pick*L,timed,values)
       supports[k].push({frame:inputs[pick].frame,weight:top,values})
    }
 }
 return (i:number)=>{
    shape(data,i*L,timed,test)
    for(let k=0;k<3;k++){
       const x=updated[k],ref=basis[k]
       let pos=0,amount=0,closest=0
       for(let j=0;j<L;j++){
          x[j]=prior*ref[j]
          pos+=ref[j]*test[j]
       }
       out[18+k]=pos
       for(const entry of supports[k]){
          if(Math.abs(entry.frame-inputs[i].frame)<=60)continue
          let near=0
          for(let j=0;j<L;j++){
             x[j]+=entry.weight*entry.values[j]
             near+=entry.values[j]*test[j]
          }
          amount++;closest=Math.max(closest,near)
       }
       normalize(x)
       out[k+12]=amount/(amount+2)
       out[k+15]=closest
       p[k]=0
       for(let j=0;j<L;j++)p[k]+=x[j]*test[j]
       out[k+21]=p[k]-pos
       for(let a=0;a<=k;a++){
          let dot=a===k?.026:0
          for(let j=0;j<L;j++)dot+=x[j]*updated[a][j]
          gram[3*k+a]=gram[3*a+k]=dot
       }
    }
    norm(p,gram,out)
    return out
 }
}
