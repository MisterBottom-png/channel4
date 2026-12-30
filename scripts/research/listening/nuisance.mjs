/** Random, decaying partials with a faint mechanical attack. No meter
 * or scale. Testing stretch, amplitude, pan-free blends and a low hiss. */
import {random} from './controls.mjs'
import {generate,subset} from './responses.mjs'
export function seeds(set){
 if(set==='validation')return Array.from({length:32},(_,i)=>601+i)
 if(set==='reserve')return [...subset('overlap'),...Array.from({length:64},(_,i)=>45001+i)]
 throw Error('Training prohibited')
}
export function make(seed,split){
 if(!seeds(split).includes(seed))throw Error('Incorrect split')
 const mix=seed>=44001&&seed<=44064
 const r=random(seed*12841+421),held=split==='reserve'
 const rate=48000,range=(lo,hi)=>lo+(hi-lo)*r()
 const trial=mix?generate(seed,'overlap'):{x:new Float32Array(Math.round(rate*range(6.7,8.35))),mode:'partial',events:[],negative:true}
 if(mix&&!trial.negative&&Math.floor((seed-44001)/8)%2)return trial
 const {x}=trial,wet=new Float32Array(x.length)
 const drive=held?range(.1,1.3):range(.2,1.05)
 for(let t=range(.05,.3);t<x.length/rate-.12;t+=range(.084,.37)){
   const hz=range(30,46)*2**(5.1*r())
   const loss=range(.98,14),gain=range(.025,.25)
   const start=Math.floor(t*rate),length=Math.min(x.length-start,Math.ceil(rate*4/loss))
   const rise=Math.floor(range(.001,.036)*rate)
   const roll=range(.42,1.65),bias=range(0,held?.0013:.00043)
   const n=Math.floor(range(4,held?16:12))
   for(let j=1;j<=n;j++){
     const f=j*hz*Math.sqrt(1+bias*j*j)
     if(f>=19000)break
     const w=2*Math.PI*f/rate
     const fall=Math.exp(-(loss+.78*j)/rate)
     const a=fall*Math.cos(w),b=fall*Math.sin(w)
     const phase=2*Math.PI*r(),peak=range(.55,1)*gain/j**roll
     let y=peak*Math.cos(phase),z=peak*Math.sin(phase)
     for(let q=0;q<length;q++){
       wet[start+q]+=y*Math.min(1,q/rise)
       const u=y*a-z*b
       z=y*b+z*a;y=u
     }
   }
   const amount=gain*range(.002,.063)
   for(let i=0;i<720&&start+i<wet.length;i++)wet[start+i]+=amount*(r()-.5)*(1-i/720)**2
 }
 const a=range(.02,.23),b=range(.04,.18)
 for(let i=0;i<x.length;i++){
   wet[i]+=a*(wet[i-763]||0)+b*(wet[i-1891]||0)
   x[i]=Math.max(-1,Math.min(1,x[i]+drive*wet[i]))
 }
 return trial
}
