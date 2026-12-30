import {readFileSync as file} from 'node:fs'
import {instantiate, merge,windows,sliceAudio,frameCount} from '../../../src/music/beat-model.ts'
import {mono12k} from '../../../src/music/input.ts'
import {prepare} from '../../../src/prepare.ts'
const bytes=name=>new Uint8Array(file('engine/'+name)).buffer
const predict=instantiate({weights:new Uint8Array(Buffer.concat(['a','b'].map(n=>file('engine/small0-'+n+'.bin')))).buffer,filter:bytes('filter.bin'),wasm:bytes('beat.wasm')})
const rate=48000,duration=48
function pulses(bpm,group,silent=false,offset=.13){
  const x=new Float32Array(rate*duration),times=[],bars=[]
  if(!bpm)return {x,times,bars}
  for(let n=0;n<1000;n++){
    const t=offset+n*60/bpm
    if(t>=duration)break
    if(silent&&t>=18&&t<30)continue
    times.push(t);if(n%group===0)bars.push(t)
    const s=Math.round(t*rate)
    for(let i=0;i<2400 && i+s<x.length;i++){
      const u=i/rate
      x[s+i]=(n%group===0?.85:.35)*Math.sin(2*Math.PI*180*u)*Math.exp(-90*u)
    }
  }
  return {x,times,bars}
}
function score(pred,truth){
  let j=0,k=0
  for(const t of pred){
   while(j<truth.length && truth[j]<t-.07)j++
   if(j<truth.length&&Math.abs(truth[j]-t)<=.07){j++;k++}
  }
  return [k,pred.length,truth.length,+(200*k/(pred.length+truth.length)).toFixed(1)]
}
for(const [bpm,g,rest] of [[120,4],[120,4,true],[120,5],[120,7],[48,4],[36,4],[72,3],[174,4],[0,0],[96,3],[160,7],[144,5],[210,7]]){
  const {x,times,bars}=pulses(bpm,g,rest)
  const {length}=frameCount(x.length)
  const pcm=mono12k(x)
  for(const mode of ['dsp','full']){
    const start=performance.now()
    const ev=mode==='full'?merge(length,windows(length).map(offset=>predict(sliceAudio(x,offset)))):undefined
    const c=prepare(pcm,12000,ev)
    const beats=c.tempo.map(b=>b.time).filter(t=>t>=0&&t<duration)
    const db=Array.from(c.downbeats).filter(t=>t>=0&&t<duration)
    const bsec=c.beatWeight.reduce((s,v)=>s+Number(v>=.86),0)/100
    const gaplock=rest?c.beatWeight.slice(2000,2800).reduce((s,v)=>s+Number(v>=.86),0):null
    const meter=c.meter
    console.log(JSON.stringify({bpm,g,rest,mode,path:c.tracking.path,bsec,gaplock,det:c.bpm,group:meter?.pulses,meter:meter?[meter.numerator,meter.denominator]:null,beats:score(beats,times),bars:score(db,bars),ms:Math.round(performance.now()-start)}))
  }
}
import {features} from '../../../src/music/features.ts'
const hz=12000,T=12
for (const amp of [0,.15,.25,.35,.45,.6]){
 const samples=new Float32Array(hz*T)
 for(let i=0;i<samples.length;i++){
  const t=i/hz
  samples[i]=.25*Math.sin(2*Math.PI*(300*t+10*t*t))+amp*Math.sin(2*Math.PI*180*t)
 }
 const c=features(samples,hz)
 let match=0,up=0,voiced=0,n=0,center=0
 for(let i=100;i<1100;i++){
   let pitch=69+12*Math.log2((300+20*i/100)/440)
   if(Math.abs(pitch-c.register[i])<=.5)match++
   if(Math.abs(69+12*Math.log2(180/440)-c.register[i])<=.5)center++
   if(c.contour[i]>.02)up++
   if(c.voicing[i]>.5)voiced++
   n++
 }
 console.log({amp,n,match,center,up,voiced})
}
