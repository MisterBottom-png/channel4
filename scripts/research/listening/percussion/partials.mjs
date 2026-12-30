/** Reproduce the two existing nuisance augmentations without evaluating
 * the legacy entry point. Preserve its exact arithmetic and training seeds.
 * Compare every one of the first 41 candidate features before using it. */
import {random} from '../controls.mjs'
export function partials(x,seed,wide) {
 const rng=random(seed*34891+(wide?477:120))
 const room=new Float32Array(x.length)
 const sum=new Float32Array(x.length)
 const wet=.08+.21*rng()
 for(let t=.11;t<x.length/48000;t+=.066+rng()*.25){
  const hz=wide?31*2**(rng()*5.4):46*2**(rng()*4.6)
  const start=Math.round(t*48000)
  const decay=wide?1.2+rng()**2*14:2+rng()*8
  const gain=.032+.19*rng(),attack=(.001+rng()**2*.035)*48000
  const stretch=rng()*(wide?.0004:.002)
  const damp=wide?.37+1.25*rng():.96,limit=wide?.42+.7*rng():1
  const count=3+Math.floor(10*rng())
  for(let n=1;n<=count;n++){
   const f=n*hz*Math.sqrt(1+n*n*stretch)
   if(f>18000*limit)break
   const size=Math.min(x.length-start,Math.ceil(48000*6/(decay+.85*n)))
   const loss=Math.exp(-(decay+.85*n)/48000)
   const phase=2*Math.PI*rng(),delta=2*Math.PI*f/48000
   const level=gain*(.49+.51*rng())/n**damp
   const a=loss*Math.cos(delta),b=loss*Math.sin(delta)
   let r=Math.cos(phase)*level,q=Math.sin(phase)*level
   for(let j=0;j<size;j++){
     sum[start+j]+=q*Math.min(1,j/attack)
     const next=r*a-q*b
     q=r*b+q*a;r=next
   }
  }
  for(let j=0;j<800&&j+start<x.length;j++)sum[start+j]+=(rng()-.5)*gain*(wide?.012:.082)*(1-j/800)**2
 }
 for(let i=0;i<x.length;i++){
   room[i]=sum[i]+wet*((room[i-1229]||0)+(room[i-1697]||0))
   x[i]=Math.max(-1,Math.min(1,x[i]+room[i]))
 }
}
