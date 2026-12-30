/** A single nonmusical excitation per source. Independently generated
 * impedance, envelope, damping, harmonic balance and inharmonic modes.
 * Validation and blind change the excitation model, not just its seed. */
import {random} from '../controls.mjs'

const rate=48000,tau=2*Math.PI
export function excitation(kind,seed,fold){
 const r=random(seed),range=(a,b)=>a+(b-a)*r()
 const p=kind===3,g=kind===4,bass=kind===5,pluck=kind===6,synth=kind===7,mallet=kind===8
 if(!(p||g||bass||pluck||synth||mallet))throw Error('Missing confuser')
 const shifted=fold!=='train',held=fold==='blind'
 const n=Math.floor(range(.48,1.3)*rate)
 const y=new Float32Array(n)
 const hz=bass?range(31,130):g?range(77,652):p?range(36,650):mallet?range(210,1440):range(58,990)
 const count=mallet?6:Math.floor(range(5,19))
 const damp=g||pluck?range(2,7):p?range(2,5):mallet?range(4,11):synth?range(.4,4):range(2,6)
 const attack=rate*range(.0004,mallet?.004:.021)
 const brightness=range(.3,1.33),pluckPos=range(.05,.46)
 const stretch=range(.00001,.0013)*(g||bass?.08:p?1:.32)
 for(let k=1;k<=count;k++){
   let f=hz*k*Math.sqrt(1+k*k*stretch)
   if(mallet&&k>1)f=hz*(k===2?range(2.42,4.23):range(1.47,2.01)*k)
   if(shifted)f*=1+range(-.0014,.0014)
   if(f>=18200)continue
   const decay=damp+(p?.93:bass?1.9:synth?.11:.64)*k
   const edge=Math.min(n,Math.ceil(5.3*rate/decay))
   const phi=tau*r(),gain=(k===1?1:range(.36,1)/k**brightness)*(g||pluck?Math.sin(pluckPos*k*Math.PI):1)
   const step=tau*f/rate
   const loss=Math.exp(-decay/rate),a=loss*Math.cos(step),b=loss*Math.sin(step)
   let x=Math.cos(phi)*gain,v=Math.sin(phi)*gain
   // An additional dispersive resonator and beating side component
   // distinguish the new bank from exactly stationary partials.
   const side=held&&k<=4?.046+.25*r():0
   const shift=step*(1+range(-.017,.017))
   let aux=side*x,q=side*v
   const c=loss*Math.cos(shift),d=loss*Math.sin(shift)
   for(let j=0;j<edge;j++){
     y[j]+=v+q
     const m=x*a-v*b
     v=x*b+v*a;x=m
     if(side){
       const w=aux*c-q*d
       q=aux*d+q*c;aux=w
     }
   }
 }
 const grit=range(.007,mallet?.38:.145)
 const impact=Math.exp(-range(63,280)/rate)
 const duration=Math.floor(n*range(.46,.86))
 let tail=1,shape=0,body=0
 const blend=held?.092:.28
 for(let j=0;j<n;j++){
   shape+=blend*(2*r()-1-shape)
   const a=y[j]*Math.min(1,j/attack)
   const v=a+grit*shape*tail
   const tone=synth?Math.tanh(2.8*v):v
   body+=.083*(tone-body)
   const out=held?.81*tone+.19*body:tone
   y[j]=out*(j>duration?Math.max(0,1-(j-duration)/(shifted?1274:2560)):1)
   tail*=impact
 }
 return y
}
