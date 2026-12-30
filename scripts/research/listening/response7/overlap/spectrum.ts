/** Learn attack shapes from the current recording. No instrument map,
 * training statistic, gain or microphone setting survives between calls. */
import {B} from '../../ghost/patch.ts'
import type {Signal} from '../types.ts'

const width=4*B
type Vector=Float64Array
export type Observation={t:number; shape:Vector}
type Column={x:Vector; similarity:number}

function dot(x:Vector,y:Vector){
   let a=0
   for(let j=0;j<width;j++)a+=x[j]*y[j]
   return a
}
function normalize(x:Vector){
   const z=Math.sqrt(dot(x,x))
   if(z>1e-10)for(let j=0;j<width;j++)x[j]/=z
   else x.fill(0)
   return x
}

// Only isolated anchors and supported overlap candidates need a view.
// Two real windows share a complex FFT. Use the existing 13 frequency
// ranges and 512-sample Hann support without rescanning the whole track.
const edges=[1,2,4,6,9,13,19,29,44,65,91,129,181,238]
const order=new Uint16Array(512),hann=new Float64Array(512)
const cos=new Float64Array(256),sin=new Float64Array(256)
for(let i=0;i<512;i++){
   order[i]=(order[i>>1]>>1)|((i&1)<<8)
   hann[i]=.5-.5*Math.cos(2*Math.PI*i/511)
   if(i<256){cos[i]=Math.cos(2*Math.PI*i/512);sin[i]=-Math.sin(2*Math.PI*i/512)}
}
// Compensate for band width and mildly downweight the first two bins
// that can swamp the attack.
const gain=[.46,.75,1,1,1.3,1.6,2.,2.55,3.,3.4,4.,4.7,5.]
export function observations(s:Signal){
   const re=new Float64Array(512),im=new Float64Array(512)
   const pre=new Float64Array(B),body=new Float64Array(B)
   function channel(at:number){
      const {left,right}=s
      if(left===right)return left
      let a=0,b=0
      for(let j=Math.max(0,at);j<Math.min(left.length,at+512);j++){
         a+=left[j]*left[j];b+=right[j]*right[j]
      }
      return b>a?right:left
   }
   function power(t:number,a:number,b:number,out:Vector){
      const left=(t+a)*240-256,right=(t+b)*240-256
      const x=channel(left),y=channel(right)
      for(let i=0;i<512;i++){
         re[order[i]]=(x[left+i]||0)*hann[i]
         im[order[i]]=(y[right+i]||0)*hann[i]
      }
      for(let step=1;step<512;step*=2){
         const delta=256/step
         for(let lo=0;lo<512;lo+=2*step)for(let u=lo,v=lo+step,w=0;u<lo+step;u++,v++,w+=delta){
            const r=re[v]*cos[w]-im[v]*sin[w],z=re[v]*sin[w]+im[v]*cos[w]
            re[v]=re[u]-r;im[v]=im[u]-z
            re[u]+=r;im[u]+=z
         }
      }
      // The total energy of a conjugate pair is twice the sum of
      // energies in the two real inputs. No phase cancellation.
      for(let j=0;j<B;j++){
         let value=0
         for(let f=edges[j];f<edges[j+1];f++){
            value+=re[f]**2+im[f]**2+re[512-f]**2+im[512-f]**2
         }
         out[j]=value*.25/(edges[j+1]-edges[j])
      }
   }
   const centers=[-1,1,2,4,5,8,11,15]
   return (t:number):Observation=>{
      power(t,-10,-4,pre)
      const x=new Float64Array(width)
      for(let d=0;d<4;d++){
         power(t,centers[2*d],centers[2*d+1],body)
         for(let j=0;j<B;j++)x[d*B+j]=gain[j]*Math.sqrt(Math.max(0,body[j]-pre[j]*(1-.12*d)))
      }
      return {t,shape:normalize(x)}
   }
}

/** Robust medoid and local average. Exclude the entire immediate
 * neighborhood of the slot under test, including its other classes. */
export function typical(anchors:Observation[],t:number):Column|null{
   const set=anchors.filter(a=>Math.abs(a.t-t)>=50)
   if(set.length<2)return null
   let index=0,quality=-1
   for(let i=0;i<set.length;i++){
      let total=0
      for(let j=0;j<set.length;j++)if(j!==i)total+=Math.max(0,dot(set[i].shape,set[j].shape)-.76)
      if(total>quality){index=i;quality=total}
   }
   if(quality<=0)return null
   const center=set[index].shape
   const mean=center.slice()
   let n=0,s=0
   for(let j=0;j<set.length;j++)if(j!==index){
      const q=dot(center,set[j].shape)
      if(q<.78)continue
      s+=q;n++
      for(let f=0;f<width;f++)mean[f]+=set[j].shape[f]
   }
   if(!n)return null
   return {x:normalize(mean),similarity:s/n}
}

/** Nonnegative coordinate descent. Estimate gains on one frequency
 * partition only, then evaluate the resulting mixture on its complement.
 * The two fits independently predict alternate frequency bands across
 * all four time intervals. */
function solve(y:Vector,cols:(Column|null)[],fold:number,missing:number,rounds:number){
   const residual=y.slice(),g=[0,0,0],norm=[0,0,0]
   for(let j=0;j<3;j++){
      const col=cols[j]
      if(!col||j===missing)continue
      for(let f=0;f<width;f++)if((f%B)%2===fold)norm[j]+=col.x[f]**2
   }
   for(let pass=0;pass<rounds;pass++)for(let j=0;j<3;j++){
      if(!norm[j])continue
      const x=cols[j]!.x
      let delta=0
      for(let f=0;f<width;f++)if((f%B)%2===fold)delta+=x[f]*residual[f]
      delta=Math.max(-g[j],delta/(norm[j]+1e-10))
      g[j]+=delta
      for(let f=0;f<width;f++)residual[f]-=delta*x[f]
   }
   let cost=0,scale=0
   for(let f=0;f<width;f++)if((f%B)%2!==fold){
      cost+=residual[f]**2
      scale+=y[f]**2
   }
   return {error:cost/(scale+1e-10),g}
}

export function fit(y:Vector,mask:number,cols:(Column|null)[],rounds=6){
   if(cols.some((col,k)=>!col&&(mask&(1<<k))))return []
   const both=[0,1].map(fold=>solve(y,cols,fold,-1,rounds))
   return cols.map((col,k)=>{
      if(!col||mask&(1<<k))return null
      let reduction=1,minimum=1,estimate=1,rival=1,error=0
      for(let fold=0;fold<2;fold++){
         const smaller=solve(y,cols,fold,k,rounds)
         const full=both[fold]
         const delta=smaller.error-full.error
         reduction=Math.min(reduction,delta/(smaller.error+1e-8))
         minimum=Math.min(minimum,delta)
         estimate=Math.min(estimate,full.g[k])
         error=Math.max(error,full.error)
         for(let j=0;j<3;j++)if(mask&(1<<j))rival=Math.min(rival,full.g[j])
      }
      return {reduction,minimum,estimate,error,rival,consistency:col.similarity}
   })
}
