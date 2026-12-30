import {random} from './controls.mjs'
/** Stationary spectral mixtures, inversions and two independent contexts.
 * Nonmusical controls. No recordings or note transcriptions. */
export function chordControl(seed,kind){
 const rng=random(seed*38771+271)
 const rate=12000,total=kind==='key'?48:5.8,detune=(rng()-.5)*.8,root=seed%12
 const shift=1+Math.floor(rng()*8)
 const x=new Float32Array(Math.round(total*rate))
 const minor=seed%2===0
 const code=root+(minor?12:0)
 const mixture=(at,seconds,pc,isMinor)=>{
   const m=48+pc
   const tonic=[0,2,isMinor?3:4,5,7,isMinor?8:9,isMinor?10:11]
   const triad=[0,isMinor?3:4,7]
   if(kind==='invert')triad[0]+=12
   if(kind==='pedal')triad.push(-17)
   if(kind==='ambiguous')triad.splice(1,1)
   if(kind==='single')triad.splice(1)
   for(const [k,d] of (kind==='key'?tonic:triad).entries()){
     let volume=kind==='key'?[.22,.11,.16,.12,.19,.115,.096][k]:kind==='pedal'&&k===3?.089:.13+.06*rng()
     const f=440*2**((m+d+detune-69)/12),phase=rng()*6
     for(let i=0;i<Math.round(rate*seconds);i++){
       const t=i/rate, u=2*Math.PI*f*t+phase
       x[at+i]+=volume*(Math.sin(u)+.14*Math.sin(2*u+.6)+.092*Math.sin(3*u))*(.91+.08*Math.sin((3+k)*t))
     }
   }
 }
 if(kind==='noise'){for(let i=0;i<x.length;i++)x[i]=.21*(rng()-.5)}
 else if(kind==='key'){
   mixture(0,total/2,root,minor)
   mixture(x.length/2,total/2,(root+shift)%12,!minor)
 }else mixture(0,total,root,minor)
 return {x,rate,ref:{code,detune,total,key2:(root+shift)%12+(minor?0:12)}}
}
export const scenes=['triad','invert','pedal','noise','ambiguous','single','key']
