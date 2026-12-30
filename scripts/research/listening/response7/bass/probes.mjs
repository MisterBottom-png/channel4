/** Matched single-hit interventions. The prediction path never imports this
 * module. Every waveform read is through the existing train-only filter.
 * Neither the mixtures nor any excerpts of them are written to disk. */
import {strict as assert} from 'node:assert'
import {random} from '../../controls.mjs'
import {instruments} from '../../percussion/mixes.mjs'

export const conditions=['repeat','colour','different','coupled','bassOnly','kickOnly','interrupted','polarity']
const fs=48000
export function stock(root){
 const {bank,digest}=instruments(root,'train')
 const only=(kind,name)=>bank.filter(t=>t.kind===kind&&(!name||t.name===name))
 return {digest,kits:['rusty','unruly'].map(key=>[0,1,2].map(k=>only(k,key))),bass:only(5)}
}
function shaped(raw,speed,tilt,release){
 const n=Math.min(Math.floor((raw.length-1)/speed),Math.round(fs*.39))
 const x=new Float32Array(n)
 let low=0,peak=0,top=0,power=0
 const blocks=[]
 for(let i=0;i<n;i++){
    const j=i*speed,t=Math.floor(j)
    const sample=raw[t]+(j-t)*(raw[t+1]-raw[t])
    low+=.07*(sample-low)
    const y=x[i]=(low+tilt*(sample-low))*Math.exp(-release*i/fs)*Math.min(1,(n-i)/720)
    peak=Math.max(peak,Math.abs(y))
    power+=y*y
    if((i+1)%240===0){
       blocks.push(power)
       top=Math.max(top,power)
       power=0
    }
 }
 assert(peak>1e-8)
 const start=240*blocks.findIndex(p=>p>=top*.075**2)
 for(let i=0;i<n;i++)x[i]/=peak
 return {x,start}
}

export function build(stock,condition,index,family=0){
 assert(conditions.includes(condition))
 const r=random(173687+index*973+family*1245511+conditions.indexOf(condition)*48131)
 const between=(a,b)=>a+(b-a)*r()
 function shuffled(a){
    const out=a.slice()
    for(let i=out.length-1;i>0;i--){
       const j=Math.floor((i+1)*r())
       const t=out[j]
       out[j]=out[i]
       out[i]=t
    }
    return out
 }
 const [kick,snare,cym]=stock.kits[index%2].map(shuffled),bass=shuffled(stock.bass)
 const places=shuffled(['k','k','k','b','b','b','target','context'])
 let position=.23
 const centers=places.map(()=>Math.round((position+=between(.46,.61))*fs))
 const n=centers.at(-1)+Math.round(.64*fs)
 const base=new Float32Array(n),added=new Float32Array(n)
 const tags=[]
 let target,at=0
 const rootK=between(.9,1.08),rootB=between(.74,1.15)
 const used=[[],[],[],[]]
 function source(kind,alternate){
    const pool=[kick,snare,cym,bass][kind]
    const a=alternate?pool[used[kind].length%pool.length]:pool[0]
    if(condition==='different')assert(!used[kind].includes(a.id))
    used[kind].push(a.id)
    return a
 }
 function emit(kind,time,level,{treatment=false,foreign=false}={}){
    const different=condition==='different'
    const tr=source(kind,different||foreign||kind===1||kind===2)
    const change=condition==='colour'||different||foreign
    const speed=(kind===0?rootK:kind===3?rootB:1)*(change?between(.976,1.024):1)
    const {x,start}=shaped(tr.x,speed,change?between(.58,1.55):1,change?between(0,3):0)
    const dest=treatment?added:base
    const polarity=(condition==='polarity'&&places[at]==='target'&&(kind===0||kind===3))?-1:1
    assert(time>=start&&time-start+x.length<=n)
    for(let j=0;j<x.length;j++)dest[time-start+j]+=x[j]*level*polarity
    if(treatment)target=time/fs
    else tags.push({kind,time:time/fs})
 }
 const offset=ms=>Math.round(ms*fs/1000)
 for(;at<places.length;at++){
    const place=places[at],time=centers[at]
    if(place==='target'){
       // The two renders differ in exactly one kick. Nuisance onset,
       // level and recording are identical even for the distorted arm.
       const scale=[.08,.14,.23,.39][Math.floor(index/2)%4]
       if(condition!=='kickOnly')emit(3,time+offset(between(-11,11)),between(.26,.64))
       if(index%3!==0||condition==='kickOnly')emit(1,time+offset(between(-13,15)),between(.13,.41))
       if(index%3===2)emit(2,time+offset(between(-12,10)),between(.15,.43))
       if(condition==='interrupted')emit(3,time+offset(between(96,151)),.28,{foreign:true})
       emit(0,time,scale,{treatment:true})
    }else if(place==='context'){
       emit(1,time,between(.22,.44))
       emit(2,time+offset(between(-18,20)),.23)
    }else{
       const paired=condition==='coupled'
       const k=paired||(condition!=='bassOnly'&&(place==='k'||condition==='kickOnly'))
       const b=paired||(condition!=='kickOnly'&&(place==='b'||condition==='bassOnly'))
       if(k)emit(0,time,between(.35,.76))
       if(b)emit(3,time,between(.23,.66))
       if(r()<.4)emit(1,time+offset(between(-32,33)),between(.05,.2))
       if(r()<.4)emit(2,time+offset(between(-32,33)),between(.09,.25))
    }
 }
 const wet=between(.035,.22),delay=offset(between(7,39))
 const drive=condition==='colour'||condition==='interrupted'?between(.48,2):0
 const noise=between(1e-5,8e-4)
 for(let i=n-1;i>=0;i--){
    base[i]+=(base[i-delay]||0)*wet+noise*(2*r()-1)
    added[i]+=(added[i-delay]||0)*wet
 }
 const transform=t=>drive?Math.tanh(drive*t):t
 let peak=0
 for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(transform(base[i])),Math.abs(transform(base[i]+added[i])))
 const gain=.89/peak
 for(let i=0;i<n;i++){
    added[i]=transform(base[i]+added[i])*gain
    base[i]=transform(base[i])*gain
 }
 assert(Number.isFinite(target)&&peak>0)
 const truth=tags.filter(a=>a.kind===0).map(a=>a.time).sort((a,b)=>a-b)
 assert(truth.every(t=>Math.abs(t-target)>.35))
 const bassTimes=tags.filter(a=>a.kind===3).map(a=>a.time)
 return {base,added,truth,bassTimes,target}
}
