/** Contrasts made only from calibration signals, impulses, shaped noise
 * and inharmonic test partials. No MIDI, musical score or reference song.
 * Render fixed 48 kHz, all compared variants share the same real clock. */
import {random} from './controls.mjs'
import {seeds} from './bursts.mjs'
export const scenarios=['break','deceptive','gain','transient','extra','return','quiet','shuffle','revoice','drums','hold','flat']
export const sceneCases=(split,limit=1)=>seeds(split).slice(0,limit).flatMap(seed=>scenarios.map(k=>[seed,k]))
const TAU=2*Math.PI
export function scene(seed,kind,rate=48000){
 const g=random(713*seed+32)
 const dt=.42+g()*.147
 const start=.72+.5*g(),length=dt*24
 const split=start+length,late=split+length,duration=late+length+1.54
 const x=new Float32Array(Math.round(duration*rate))
 const groups=Array.from({length:18},()=>[216+g()*460,172+g()*318,315+g()*540])
 const color=groups.map(([f,g,h])=>[f,g,h])
 function hit(at,scale,freq,decay,noise=0){
  const s=Math.round(at*rate),end=Math.min(x.length,s+Math.round(rate*7/decay))
  for(let i=s;i<end;i++){
   const v=(i-s)/rate
   x[i]+=scale*Math.exp(-v*decay)*(Math.sin(TAU*freq*v)*(1-noise)+(g()-.5)*noise*2)
  }
 }
 function tone(time,span,freq,level,wobble=0){
   const initial=Math.round(time*rate),n=Math.min(x.length-initial,Math.round(span*rate))
   for(let i=0;i<n;i++){
     const a=i/rate,z=TAU*freq*a+wobble*Math.sin(a*8.46)
     const w=Math.min(1,i/(.036*rate),(n-i)/(.046*rate))
     x[initial+i]+=level*w*(Math.sin(z)+.29*Math.sin(2*z)+.115*Math.sin(3*z))
   }
 }
 const empty=kind==='break'||kind==='deceptive'
 const surge=kind==='break'||kind==='extra'
 const changed=['return','shuffle','revoice','quiet','extra','hold'].includes(kind)
 const shape=kind==='revoice'?.86+.34*g():1
 const ratio=kind==='revoice'?2**(5/12):1
 const change=kind==='gain'?.36:1
 for(let b=0;b<3;b++){
  const t=start+length*b
  const soft=b<2?change:b===2&&kind==='quiet'?.27:1
  const end=b===1&&empty?late-3.1:t+length
  const blend=b===2&&kind==='deceptive'?.085:1
  const bass=surge&&b===2
  for(let j=0;j<24&&t+j*dt<end;j++){
   const now=t+j*dt
   const level=soft*blend*(b===1&&empty?.38+.9*j/22:1)
   const strong=j%3===0?1:.52
   // Distinct centred impacts plus very short high-frequency noise.
   hit(now,level*(bass?.48:.12)*strong,bass?74:184,bass?19:45)
   hit(now+dt*.50,level*.053,6100,54,.42)
   if(bass)hit(now+dt*.75,level*.08,2027,32,.82)
   if(kind==='hold'&&b===2)tone(now,.81*dt,89+.3*j,.14)
  }
  if(kind==='hold'&&b===2)tone(t,length*.91,542,.158,.15)
  if(kind==='drums')continue
  if(changed){
    for(let j=0;j<8;j++){
      const n=b===1?8+j:b===2&&kind==='shuffle'?7-j:j
      const scale=b===2?shape:1
      const at=t+length*j/8*scale
      const span=Math.min(length/8*scale,end-at)
      for(let k=0;k<3;k++)if(span>.12)tone(at,span,color[n][k]*(b===2?ratio:1),(.116-.033*k)*soft,.10)
    }
  }else if(!empty||b<2){
    // Identical steady texture on both sides of the gain step.
    for(let j=0;j<8;j++){
      const at=t+length*j/8
      if(end>at+.25)tone(at,Math.min(end-at,length/8),327.3,soft*.12,.02)
    }
  }
  if(bass)tone(t,length,74,.16)
 }
 if(kind==='transient')hit(late,.81,68,31)
 return {x,rate,targets:{start,split,late,shape,ratio,empty,surge,dt,kind,duration}}
}
