/** Seeded, nonmusical impulse response probes. There are no pitched
 * song examples, assets or teacher outputs in the training data. */
import {random} from './controls.mjs'
const modes=['scatter','rapid','together','layers','hatLayer','soft','loops','negative']
export const kinds=['impact','strike','tick']
export function seeds(set){
 const [a,b]={dev:[113,160],train:[401,496],validation:[601,632],reserve:[2003,2066]}[set]
 return Array.from({length:b-a+1},(_,i)=>a+i)
}
export function generate(seed,set) {
 const rng=random(seed*963+21),mode=modes[seed%8],rate=48000
 const held=set==='reserve',shift=set==='validation'
 const duration=8.9+2.6*rng(),samples=Math.round(duration*rate)
 const x=new Float32Array(samples),events=[]
 const range=(a,b)=>a+(b-a)*rng()
 function impulse(t,idx,gain=1){
   if(t>duration-.092)return
   const first=Math.round(t*rate)
   events.push({t:first/rate,kind:kinds[idx]})
   const l=gain*range(.19,.62)
   const phase=range(0,6.28),edge=range(92,295)
   const freq=idx===0?range(44,91):range(148,334)
   const top=idx===2?range(6380,15220):range(1850,5200)
   const ring=range(.003,.26)
   const decay=(idx===0?range(7,22):idx===1?range(12,46):range(19,128))*(held?range(.58,1.56):shift?range(.84,1.11):1)
   const cutoff=range(.095,.38),shimmer=range(.15,.83)
   let a=0,b=0,c=0,d=0
   for(let i=0;i<Math.min(7*rate/decay,samples-first);i++){
     const u=i/rate
     const env=l*Math.exp(-decay*u)*Math.min(1,u*950)
     if(idx===0){
       const wave=2*Math.PI*(freq*u+edge*.026*(1-Math.exp(-u/.026)))
       x[first+i]+=env*(Math.sin(wave+phase)+ring*Math.sin(2*wave+.15)+.25*(rng()-.5)*Math.exp(-240*u))
     }else{
       const y=2*rng()-1
       a+=cutoff*(y-a);b+=.043*(a-b)
       const high=(y-2*c+d)*.39;d=c;c=y
       const tone=Math.sin(2*Math.PI*top*u+phase)
       if(idx===1){
         const body=.39*Math.sin(2*Math.PI*freq*u)*Math.exp(-19*u)
         x[first+i]+=env*(1.9*(a-b)+.34*shimmer*high+body+tone*ring)
       }else{
         const partial=.36*Math.sin(2*Math.PI*top*.638*u)
         x[first+i]+=env*(shimmer*high+(1-shimmer*.86)*(.53*tone+partial))
       }
     }
   }
 }
 // Aperiodic starts. A close repeat belongs to the same instrument only
 // in the roll and subdivision controls.
 let k=0
 if(mode!=='negative')for(let t=.18+range(0,.14);t<duration-.28;t+=range(.26,.65)){
   const idx=Math.floor(range(0,3))
   if(mode==='rapid'){
     for(let j=0;j<4;j++)impulse(t+j*(idx===0?.092:.056),idx,j%2?.28:1)
     t+=.24
   }else if(mode==='hatLayer'){
     impulse(t,k%2)
     const space=t<duration*.52?.128:.064
     for(let j=0;j*space<.32;j++)impulse(t+j*space,2,.56)
     t+=.21
   }else{
     let gain=mode==='soft'&&k%3!==0?.18:1
     impulse(t,idx,gain)
     if(mode==='together'||mode==='layers'||mode==='loops'){
       impulse(t+(mode==='layers'?range(-.014,.016):0),(idx+1)%3,range(.43,.88))
       if(mode==='together'&&k%2===0)impulse(t,(idx+2)%3,.5)
     }
   }
   k++
 }
 // Independent negatives: sustained FM, short pitched tones, wind,
 // irregular formant-like filtered noise, and a pedal below 140 Hz.
 const noise=mode==='negative'?.08:held?.021:.008
 const bass=range(69,147)
 const vol=mode==='layers'||mode==='soft'||mode==='negative'?.21:range(.008,.066)
 const rate1=range(2,7)
 let lo=0,old=0
 for(let i=0;i<x.length;i++){
   const t=i/rate
   lo+=.093*(2*rng()-1-lo)
   const e=Math.sin(rate1*t)+.49*Math.sin(3*t)
   x[i]+=noise*(.8+e*.29)*(lo+range(-.16,.16))+vol*Math.sin(2*Math.PI*(bass*t+.18*Math.sin(t*5)))*(.46+.22*e)
   if(held&&i>1043){const v=x[i];x[i]+=.14*old+.1*x[i-1043];old=v}
 }
 for(let t=range(0,.52);t<duration;t+=range(.28,.92)){
   const f=range(90,1150),first=Math.round(t*rate)
   const hz=range(.8,2.1)*f,amount=vol*range(.25,1.36),dur=range(.13,.74)
   for(let j=0;j<Math.min(samples-first,dur*rate);j++){
     const u=j/rate
     x[first+j]+=amount*Math.sin(Math.PI*u/dur)**.72*(Math.sin(2*Math.PI*f*u)+.31*Math.sin(2*Math.PI*hz*u))
   }
 }
 const gain=range(.19,.91)
 for(let i=0;i<x.length;i++)x[i]=Math.max(-1,Math.min(1,x[i]*gain))
 return {x,events:events.sort((a,b)=>a.t-b.t),mode}
}
