/** Freeze the nonlinear predictions first. Reuse production suppression on
 * each declared operating point. No grounded onset data in this program. */
import {transientHead} from '../../../src/music/hit-model.ts'
import {acousticHits,classify} from '../../../src/music/transients.ts'
import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {kinds} from './bursts.mjs'
const [original,broad,modelPath,basePath,dest,lock]=process.argv.slice(2)
const {models}=JSON.parse(file(modelPath))
const base=JSON.parse(file(basePath))
const old=transientHead(new Float16Array(new Uint8Array(Buffer.from(base.data,'base64')).buffer),base.width)
const frozen=lock?unseal(lock):null
const digest=sha(file(modelPath)),prior=sha(file(basePath))
if(frozen&&(frozen.code.model!==digest||frozen.code.prior!==prior))throw Error('Network change')
const blend=(f,g,w)=>x=>{
 const a=f(x)
 return g(x).map((b,i)=>a[i]+w*(b-a[i]))
}
const bank={signal:acousticHits,old}
for(const [id,m] of Object.entries(models)) {
 const half=bank[id]=transientHead(new Float16Array(m.weights),m.width)
 for(const w of [.25,.5,.75])bank[id+'p'+(100*w)]=blend(old,half,w)
 bank[id+'i8']=transientHead(m.weights.map(x=>m.scale8*Math.round(x/m.scale8)),m.width)
 bank[id+'f32']=transientHead(new Float32Array(m.weights),m.width)
}
const selected=frozen?Object.keys(frozen.cuts):Object.keys(bank)
const cuts=Array.from({length:17},(_,i)=>(i+3)/20)
const grid=Object.fromEntries(selected.map(id=>[id,frozen?[frozen.cuts[id]]:id==='old'?[base.thresholds]:
 id==='signal'?[[.5,.4,.45]]:cuts.map(x=>[x,x,x])]))
const rows=[],obs=[]
for(const src of [original,broad]){
 const data=unseal(src)
 if(data.split!==(lock?'reserve':'validation'))throw Error('Use validation only prior to freeze')
 obs.push(sha(file(src)))
 for(const {seed,digest,duration,wide} of data.rows){
   const inputs=wide.map(([frame,...v])=>({frame,values:Float32Array.from(v)}))
   const out={}
   for(const name of selected){
     const predict=bank[name],now=performance.now()
     const s=inputs.map(x=>predict(x.values)),ms=performance.now()-now
     const events=grid[name].map(cut=>{
       let i=0
       return classify(inputs,duration,()=>s[i++],cut).map(h=>[kinds.indexOf(h.kind),Math.round(200*h.peak)])
     })
     out[name]={events,ms}
   }
   rows.push({seed,digest,duration,out})
 }
}
seal(dest,{rows,split:frozen?'reserve':'validation',grid,code:{model:digest,prior,obs,lock:lock?sha(file(lock)):null,
 script:sha(file(new URL(import.meta.url))),classify:sha(file('src/music/transients.ts')),head:sha(file('src/music/hit-model.ts'))}})
console.log('Signals',rows.length,'methods',selected.length)
