import {transientHead} from '../../../src/music/hit-model.ts'
import {acousticHits,classify} from '../../../src/music/transients.ts'
import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [observations,modelPath,dest,selectionPath]=process.argv.slice(2)
const {rows,split,code}=unseal(observations)
const {models}=JSON.parse(file(modelPath))
const thresholds=selectionPath?JSON.parse(file(selectionPath)).selection:null
if(split!=='validation'&&!thresholds)throw Error('Use fixed validation thresholds')
const build=({weights,width,channels,scale8},type='full')=>{
 const p=type==='f16'?new Float16Array(weights):type==='i8'?weights.map(k=>scale8*Math.round(k/scale8)):type==='f32'?new Float32Array(weights):weights
 return transientHead(p,width,channels)
}
const independent=[0,1,2].map(n=>build(models['independent'+n]))
const neural=build(models.shared)
const policies={analytic:acousticHits,basic:build(models.basic),logistic:build(models.logistic),
 shared:neural,independent:x=>independent.map(f=>f(x)[0]),
 mixed:x=>{const a=acousticHits(x);return neural(x).map((v,i)=>.72*v+.28*a[i])},
 f16:build(models.shared,'f16'),f32:build(models.shared,'f32'),i8:build(models.shared,'i8')}
if(process.argv.includes('--deployed')){
 const {transientModel}=await import('../../../src/music/hits.ts')
 const packed=JSON.parse(file('engine/hits.json'))
 if(!thresholds||thresholds.shared.join(',')!==packed.thresholds.join(','))throw Error('Mismatched thresholds')
 if(!transientModel())throw Error('Deployment decoder unavailable')
 policies.deployed=transientModel()
}
const designs={}
const cuts=Array.from({length:16},(_,i)=>(i+3)/20)
const pack=(o)=>o.map(([frame,...v])=>({frame,values:Float32Array.from(v)}))
for(const row of rows){
 const wide=pack(row.wide),basic=pack(row.basic)
 for(const [name,fn] of Object.entries(policies)){
   const obs=name==='basic'?basic:wide
   const start=performance.now()
   const scores=obs.map(o=>fn(o.values))
   const cost=performance.now()-start
   if(name==='deployed')for(const [i,o] of obs.entries()){
     const ref=policies.f16(o.values)
     if(scores[i].some((x,j)=>Math.abs(x-ref[j])>1e-8))throw Error('Export mismatch')
   }
   const variant=['f32','f16','i8','deployed'].includes(name)?'shared':name
   const threshold=thresholds?[thresholds[variant]]:cuts.map(c=>[c,c,c])
   const list=threshold.map(values=>{
     let i=0
     const hits=classify(obs,row.duration,()=>scores[i++],values)
     return hits.map(e=>[['impact','strike','tick'].indexOf(e.kind),e.peak])
   })
   const entry=designs[name]??={threshold,signals:[]}
   entry.signals.push({seed:row.seed,duration:row.duration,digest:row.digest,ms:[...row.ms,cost],list})
 }
}
seal(dest,{designs,split,code:{...code,head:sha(file('src/music/hit-model.ts')),weights:sha(file(modelPath)),observations:sha(file(observations)),predict:sha(file('scripts/research/listening/burst-predict.mjs')),validation:selectionPath?sha(file(selectionPath)):null}})
