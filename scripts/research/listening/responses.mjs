/** Aperiodic single-body impulse responses. No imported samples, pitch
 * sequences or meters. Each entire experiment belongs to just one fold. */
import {random} from './controls.mjs'
import {kinds} from './bursts.mjs'
const rate=48000,tau=2*Math.PI
const modes=['alone','bright','room','overlap','rare','soft','tones','air']
export function subset(split){
 const [first,n]={train:[41001,96],validation:[42001,32],reserve:[43001,64],overlap:[44001,64]}[split]
 return Array.from({length:n},(_,i)=>first+i)
}
export function generate(seed,split){
 if(!subset(split).includes(seed))throw Error('Incorrect fold')
 const rng=random(seed*19+7963),held=split==='reserve'||split==='overlap'
 const range=(a,b)=>a+(b-a)*rng()
 const mode=modes[(seed-1)%8]
 const negative=mode==='tones'||mode==='air'
 const n=Math.floor(rate*range(6.7,8.35)),x=new Float32Array(n),events=[]
 const noise=()=>rng()*2-1
 const tau0=tau/rate
 const energy=mode==='soft'?.24:1
 function add(time,k,gain){
   const start=Math.round(time*rate)
   if(start<0||start+rate*.10>=n)return
   if(k<3)events.push({t:start/rate,kind:kinds[k]})
   const low=k===0,mid=k===1,high=k===2,other=k===3
   const freq=low?range(43,98):mid?range(113,325):high?range(2050,5650):range(58,1750)
   const decay=(low?range(7,28):mid?range(8,41):high?range(7,112):range(2,17))*(held?range(.55,1.22):1)
   const length=Math.min(Math.ceil(6*rate/decay),n-start)
   const burst=new Float32Array(length)
   const rise=other?range(.002,.047):range(.00004,.0019)
   const amount=low?range(.01,.20):mid?range(.25,1.05):high?range(.17,.95):range(.002,.1)
   const bright=mode==='bright'||held
   let lo=0,top=0,last=0
   const brightCut=high?range(.28,.92):mid?range(.025,.25):.12
   const b=other?range(.02,.43):low?range(.055,.54):range(.35,.99)
   const width=mid?range(0,12):range(0,2.4)
   const tap=range(.02,.26),dust=range(.08,.84)
   const wire=range(140,650)
   for(let j=0;j<length;j++){
     const s=j/rate
     const w=noise()
     top+=b*(w-top);lo+=brightCut*(top-lo)
     const metallic=bright?(top-lo)*.62+(w-last)*.38:top-lo
     last=w
     let r=high?metallic:mid?top-lo:low?top:lo
     if(held)r*=.83+.33*Math.sin(wire*16*s)
     const snap=(mid?1+.48*Math.sin(tau*wire*s)*Math.exp(-s*92):1)
     burst[j]+=amount*r*Math.exp(-s*width)*snap+tap*w*Math.exp(-s*rangeFast(high,other,low))*dust
   }
   function rangeFast(h,o,l){return h?110:o?280:l?550:370}
   // Modes of an inharmonic plate or a resonant cavity. Metallic
   // partials and air pulses may outlive the sharp initial edge.
   const count=other?6:high?Math.floor(range(6,14)):4
   for(let i=0;i<count;i++){
     const ratio=other?i+1:i===0?1:high?range(1.09,4.812):range(1.2,2.36)*(i+.32)
     const hz=ratio*freq
     if(hz>=19600)continue
     const level=(high?range(.024,.18):i===0?low?.86:mid?range(.21,.56):.76:range(.04,.3)/i)
     const slope=other?range(-.006,.006):low?range(.28,3.8):range(-.03,.22)
     const d=low?range(.008,.045):range(.002,.018)
     const speed=hz*tau0
     let phase=range(0,tau),change=speed*slope
     const fall=Math.exp(-1/(d*rate))
     const tail=Math.exp(-decay*range(.002,.43)*i/rate)
     let amplitude=level
     for(let j=0;j<length;j++){
       if(held&&low)phase+=speed*(1+slope/(1+j/(rate*d))**2)
       else {phase+=speed+change;change*=fall}
       burst[j]+=amplitude*Math.sin(phase)
       amplitude*=tail
     }
   }
   let peak=1e-8
   for(let j=0;j<length;j++){
      burst[j]*=Math.exp(-decay*j/rate)*Math.min(1,j/(rise*rate))
      peak=Math.max(peak,Math.abs(burst[j]))
   }
   const scale=gain/peak
   for(let j=0;j<length;j++)x[start+j]+=burst[j]*scale
 }
 if(!negative){
   for(let t=range(.1,.45);t<n/rate-.2;t+=mode==='rare'?range(1,2.6):range(.16,.66)){
     const k=Math.floor(3*rng())
     add(t,k,energy*range(.13,.98))
     if(mode==='overlap'||mode==='room'&&rng()<.35){
       add(t+range(-.011,.023),(k+1)%3,range(.12,.6))
       if(rng()<.36)add(t+range(-.008,.005),(k+2)%3,range(.11,.43))
     }
   }
 }
 if(!['alone','bright','air'].includes(mode)){
   for(let t=range(.09,.65);t<n/rate-.1;t+=range(.21,.83))add(t,3,range(.02,.28)*(mode==='tones'?2:1))
 }
 const grit=mode==='air'?range(.014,.055):range(.0008,.012)
 let slow=0,tail=0
 const filter=mode==='bright'?1:range(.34,1)
 for(let j=0;j<n;j++){
   slow+=.083*(noise()-slow)
   const v=x[j]+grit*(.35*noise()+slow*(1+.8*Math.cos(j*.0016)))
   tail+=filter*(v-tail)
   x[j]=tail
 }
 if(mode==='room'||held){
   const tap=x.slice()
   for(let i=0;i<(held?7:4);i++){
     const lag=Math.floor(range(.006,.1)*rate),gain=range(-.16,.22)*Math.exp(-11*lag/rate)
     for(let j=lag;j<n;j++)x[j]+=gain*tap[j-lag]
   }
 }
 const factor=range(.18,1.2)
 for(let j=0;j<n;j++)x[j]=held?Math.tanh(factor*x[j]):Math.min(1,Math.max(-1,factor*x[j]))
 return {x,events:events.sort((a,b)=>a.t-b.t),mode,negative}
}
