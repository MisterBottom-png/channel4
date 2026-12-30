/** Pure summaries for the overlap and kick hypotheses. The zero point
 * is one of the unchanged 200 Hz candidates. Current, prior and decay
 * observations use the same in-memory 48 kHz short spectra as the base.
 * Posterior context is provided only from this clip, excluding the row.
 */
import type {OnsetInput} from '../../../../src/music/transients.ts'
import {B,PLANE} from '../ghost/patch.ts'
export const D=192
const edges=[0,1,2,4,7,10,13]
const bound=(s:number)=>Math.max(-1,Math.min(1,s))
const unit=(s:number)=>Math.max(0,Math.min(1,s))
const shift=(a:number,b:number,eps:number)=>(a-b)/(a+b+eps)
export function bands(){
 const u=new Float64Array(6*24)
 function side(m:Float32Array,x:Float32Array,f:Float32Array){
    let signal=1e-10
    for(let i=0;i<PLANE;i++)signal+=m[i]
    const eps=signal*.000039+1e-9
    for(let k=0;k<6;k++){
       const a=edges[k],b=edges[k+1]
       for(let r=0;r<24;r++){
          let power=0
          for(let j=a;j<b;j++)power+=m[B*r+j]**2
          u[24*k+r]=Math.sqrt(power/(b-a))
       }
    }
    // Change in three different measurements. Bands 0..5 cover
    // 94–188, 188–375, 375–844, 844–2719, 2719–8531, 8531–22313 Hz.
    for(let k=0;k<6;k++){
       const base=24*k,h=24+16*k
       for(let l=0;l<3;l++){
          const j=base+8*l
          const a=u[j],b=u[j+1],c=u[j+2],d=u[j+3],e=u[j+4]
          const f0=u[j+5],g=u[j+6],i=u[j+7]
          const onset=.21*c+.44*d+.35*e
          const reference=.35*a+.65*b,late=.36*f0+.4*g+.24*i
          // Extrapolate a bounded decay in the magnitude domain. Do
          // not mistake the tail's absolute level for a new attack.
          const prev=b*Math.max(.47,Math.min(1.11,(b+eps)/(a+eps)))
          const excess=Math.max(0,onset-prev)
          const leverage=shift(onset,reference,eps)
          const skew=shift(onset,late,eps)
          if(l===0){
             f[h]=leverage
             f[h+1]=skew
             f[h+2]=shift(d,c,eps)
             f[h+3]=shift(e,d,eps)
             f[h+4]=shift(f0,g,eps)
             f[h+5]=shift(g,i,eps)
             f[h+6]=shift(excess,.47*late+.28*reference,eps)
             f[h+7]=bound(Math.log2(1+onset/(signal/2600))/4-.98)
             f[h+8]=shift(Math.max(c,d,e),.5*(c+e),eps)
          }else if(l===1){
             f[h+9]=leverage
             f[h+10]=skew
             f[h+11]=shift(2*onset,.21*u[base+2]+.44*u[base+3]+.35*u[base+4],eps)
          }else{
             f[h+12]=leverage
             f[h+13]=skew
             f[h+14]=shift(2.2*onset,.21*u[base+2]+.44*u[base+3]+.35*u[base+4],eps)
             f[h+15]=shift(excess,.62*late+.25*reference,eps)
          }
       }
    }
    // Inspect the upper spectrum at contact and through the decay.
    for(let j=0;j<4;j++){
       const r=[2,3,4,6][j]*B
       for(let b=0;b<4;b++)f[120+4*j+b]=shift(m[r+9+b],m[r+8+b],eps)
    }
    // Low-frequency mass/concentration, partial regularity and persistence.
    for(let j=0;j<4;j++){
       const a=41+18*(j+1),b=137+34*(j+1),o=136+j*11
       for(let i=0;i<4;i++)f[o+i]=2*x[a+i]-1
       for(let i=0;i<7;i++)f[o+4+i]=2*x[b+[20,21,25,28,31,32,33][i]]-1
    }
    for(let j=0;j<6;j++){
       f[180+j]=x[6*j]-.65
       f[186+j]=2*x[6*j+4]-1
    }
    f[19]=2*x[40]-1
    f[20]=2*x[37]-1
    f[21]=2*x[38]-1
    f[22]=2*x[131]-1
    f[23]=2*x[132]-1
 }
 return side
}
export function local(list:OnsetInput[],p:Float64Array){
 const temp=new Float64Array(18)
 let left=0,right=0
 return function context(i:number,f:Float32Array){
    const t=list[i].frame
    while(left<i&&t-list[left].frame>120)left++
    while(right<list.length&&list[right].frame-t<=120)right++
    temp.fill(0)
    let energy=0
    for(let j=left;j<right;j++){
       if(j===i)continue
       const lag=t-list[j].frame,d=Math.abs(lag)
       const near=unit((9-d)/5),ring=unit((d-4)/8)*unit((52-d)/22)
       const other=unit((d-5)/10)*unit((121-d)/46)
       energy=Math.max(energy,other*list[j].values[40])
       for(let k=0;k<3;k++){
          const q=p[3*j+k],pos=(lag>0?9:12)+k
          temp[6+k]=Math.max(temp[6+k],near*q)
          temp[pos]=Math.max(temp[pos],ring*q)
          temp[15+k]=Math.max(temp[15+k],other*q)
       }
    }
    for(let k=0;k<3;k++){
       const q=p[3*i+k]
       f[k]=bound(Math.log((q+1e-8)/(1-q+1e-8))/7)
       f[3+k]=2*q-1
    }
    for(let k=6;k<18;k++)f[k]=2*temp[k]-1
    f[18]=shift(list[i].values[40],energy,.03)
 }
}
