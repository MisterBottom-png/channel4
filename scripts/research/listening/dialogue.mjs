/** Abstract listener probes. Inharmonic carriers with a repeated calibration
 * pattern and a separate, controlled change in the filter or articulation.
 * These are detector negatives/positives, not recordings or named parts. */
import {random} from './controls.mjs'
const kinds=['stationary','level','filter','rhythm','articulation','layer','melodic','interrupt','doublet']
export function roster(fold,n){
 const start=fold==='dev'?16201:fold==='reserve'?39001:0
 if(!start||n<1||n>36)throw Error('Invalid split')
 return Array.from({length:n},(_,i)=>kinds.map(kind=>({seed:start+i,kind}))).flat()
}
export function generate(seed,kind,rate=48000){
 const g=random(seed)
 const tick=.312+.13*g(),length=tick*[7,9,11][seed%3]*2
 const opening=.71+.84*g()
 const cycle=length*(1+.025*g())
 const at=opening+2*cycle
 const next=at+(kind==='doublet'?4.3+1.9*g():cycle*2)
 const duration=opening+6*cycle+.62
 const n=Math.floor(duration*rate)
 const x=new Float32Array(n)
 const period=6+Math.floor(g()*5)
 const carriers=Array.from({length:period},()=>[91+56*g(),216+360*g(),478+288*g()])
 const section=t=>t>=at&&t<next
 const factor=t=>kind==='level'&&section(t)?.36:1
 const tau=2*Math.PI
 // A stationary loop has the same strong internal frequency changes
 // and onset pattern as the positive trials.
 for(let k=0;k<6;k++){
  const start=opening+k*cycle,stop=start+cycle
  const gap=kind==='rhythm'&&section(start)?tick*.59:tick
  for(let j=0;start+j*gap<stop-.036;j++){
    const onset=start+j*gap
    const scale=.132*factor(onset)*(j%3===0?1:.49)
    for(let i=0;i<Math.floor(.192*rate);i++){
      const u=i/rate,index=Math.floor(rate*onset)+i
      x[index]+=scale*(Math.exp(-u*30)*Math.sin(tau*(89+54*Math.exp(-u*40))*u)+.20*Math.exp(-u*55)*(2*g()-1))
    }
  }
  for(let j=0;j<period;j++){
    const a=start+cycle*j/period,b=start+cycle*(j+1)/period
    const v=carriers[j]
    const first=Math.round(a*rate),end=Math.round(b*rate)
    for(let i=first;i<end;i++){
      const t=i/rate,u=(i-first)/rate,h=section(t)
      const w=factor(t)*Math.min(1,u/.013,(end-i)/(.046*rate))
      const A=tau*u*v[0],B=tau*u*v[1],C=tau*u*v[2]
      const role=h&&(kind==='filter'||kind==='doublet')
      const envelope=h&&kind==='articulation'?Math.exp(-u*12):.77
      const attack=role?.19*Math.sin(3.017*B)+.132*Math.sin(4.024*B)+.092*Math.sin(5.041*B):
        .19*Math.sin(B)+.086*Math.sin(2.009*B)+.024*Math.sin(3.017*B)
      const contour=h&&kind==='melodic'?.155*Math.sin(tau*u*(v[2]*1.627+38*u)):.084*Math.sin(C)
      x[i]+=w*(.128*Math.sin(A)+envelope*attack+contour)
      if(kind==='layer'&&h)x[i]+=w*(.15*Math.sin(5.843*A)+.086*Math.sin(3.033*A)+.15*Math.sin(1.47*B))
    }
  }
 }
 if(kind==='interrupt')x.fill(0,Math.floor(at*rate),Math.floor(next*rate))
 return {x,rate,targets:['level','stationary'].includes(kind)?[]:[at,next],cycles:[1,2,3,4,5].map(j=>opening+cycle*j)}
}
