/** Blinded descriptor extraction, then a separate reference pass. Run
 * 'labels' only after sealing predictions for the requested test split. */
import {writeFileSync as save,readFileSync as file,mkdirSync,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {T,SR,localBank,specifications,timbreScene,targets} from './timbre-controls.mjs'
import {peakBank} from '../../../src/music/peaks.ts'
import {features} from '../../../src/music/features.ts'
import {harmonicField} from '../../../src/music/field.ts'
import {streamSteps} from '../../../src/music/streams.ts'
import {run} from '../../../src/music/pass.ts'
import {voices} from '../../../src/music/voices.ts'
import {activity,lineLevel} from '../../../src/music/activity.ts'
import {prominence} from '../../../src/music/prominence.ts'
import {COLOR,colorSteps} from '../../../src/music/color.ts'
import {sha,seal,unseal} from './inputs.mjs'
const [job,split,dest,sources,limit]=process.argv.slice(2)
if(!['input','labels'].includes(job))throw Error('Explicit operation required')
const bank=localBank(sources,split),rows=[]
const specs=specifications(split,!!bank).slice(0,Number(limit)||undefined)
mkdirSync(dest,{recursive:true})
const code=Object.fromEntries([...['color','peaks','field','features','spatial','streams','bridges','voices','prominence','activity'].map(k=>'src/music/'+k+'.ts'),
 ...['timbre-controls','timbre-input','controls'].map(k=>'scripts/research/listening/'+k+'.mjs')].map(k=>[k,sha(file(k))]))
function output(name){
 const path=join(dest,name+'.bin'),fd=openSync(path,'wx',0o600),hash=createHash('sha256')
 let size=0
 return {
   add(a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);if(writeSync(fd,b)!==a.byteLength)throw Error('Short write')
     hash.update(b);size+=a.byteLength},
   seal(){closeSync(fd);return {name,bytes:size,sha:hash.digest('hex')}}
 }
}
const meta={code,split,bank:!!bank,count:specs.length,hz:25,frames:T,global:56,local:32,features:COLOR}
if(job==='input'){
 const data=output('input'),pitches=output('tracking')
 const motion=process.env.MEASURE_GESTURE==='1'?output('context'):null
 let stamp=performance.now()
 for(const spec of specs){
   const {pcm}=timbreScene(spec,bank)
   const start=performance.now()
   const field=harmonicField(T,SR,undefined,true)
   const observer=peakBank(T,SR,2048,field.observe)
   const f=features(pcm,SR,observer)
   const p=observer.finish()
   const t1=performance.now()
   const lines=run(streamSteps(field.data,p.tone))
   const t2=performance.now()
   const x=run(colorSteps(field.data,p,lines))
   const t3=performance.now()
   data.add(x)
   if(motion){
     const {lead,rival,bass}=voices(p)
     const source=prominence(lines,lead,rival)
     const sustain=v=>activity(v,lineLevel(p,v),f.duration).sustain
     if(f.onset.length!==T*4||f.energy.length!==T*4||source.role.length!==T)throw Error('Incorrect observation duration')
     for(const a of [f.onset,f.energy,p.tone,sustain(source.lead),sustain(bass),source.lead.direction,Float32Array.from(source.role)])
       motion.add(a)
   }
   for(const l of lines)pitches.add(l.pitch)
   rows.push({pcm:sha(pcm),descriptors:sha(x),cost:[t1-start,t2-t1,t3-t2]})
   if(rows.length%96===0||rows.length===2)console.log(rows.length,specs.length,Math.round((performance.now()-stamp)*.01)/10)
 }
 seal(join(dest,'input.json'),{...meta,rows,data:data.seal(),tracking:pitches.seal(),motion:motion?.seal()})
}else{
 const frozen=unseal(join(dest,'input.json'))
 if(!['train','validation','development'].includes(split)&&!process.env.SEALED_VOCAL_FORECAST)throw Error('Seal the forecast before grading')
 if(split==='reserve'){
   const prev=unseal(process.env.SEALED_VOCAL_FORECAST)
   if(prev.input!==sha(file(join(dest,'input.json'))))throw Error('The forecasts use different inputs')
 }
 const raw=file(join(dest,'tracking.bin'))
 if(frozen.tracking.sha!==sha(raw)||frozen.count!==specs.length)throw Error('Different observations')
 const estimates=new Float32Array(new Uint8Array(raw).buffer)
 const y=output('targets'),power=output('power')
 for(const [i,spec] of specs.entries()){
   const {pcm,parts}=timbreScene(spec,bank)
   if(sha(pcm)!==frozen.rows[i].pcm)throw Error('Changed calibration mixture')
   const truth=targets(parts)
   const out=new Int8Array(T*44).fill(-1)
   const strength=new Uint8Array(T*8)
   for(let f=0;f<T;f++){
     const {flags,sources:ref,power,unknown}=truth[f]
     out.set(flags,f*44)
     const total=power.reduce((a,b)=>a+b,0)
     for(let k=0;k<8;k++)strength[8*f+k]=Math.round(255*Math.sqrt(power[k]/(total||1)))
     for(let l=0;l<4;l++){
       const q=estimates[(i*4+l)*T+f],base=f*44+8+9*l
       if(!q||unknown)continue
       const hits=ref.filter(([p])=>Math.abs(p-q)<=.5)
       out[base+8]=+(hits.length>0)
       // A correctly tracked tone has one class. A merged pitch, missing
       // label or erroneous estimate has no trustworthy family reference.
       if(hits.length!==1)continue
       out.fill(0,base,base+8)
       out[base+hits[0][1]]=1
     }
   }
   y.add(out);power.add(strength)
   rows.push({kind:spec.kind,seed:spec.seed,id:spec.scene})
 }
 seal(join(dest,'labels.json'),{...meta,rows,labels:y.seal(),power:power.seal(),source:sha(file(join(dest,'input.json')))})
}
console.log(job,specs.length)
