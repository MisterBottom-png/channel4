/** Trace only the original development records. A truth label may
 * describe an error, never change the predictions or candidate set. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {unseal,seal,sha} from '../inputs.mjs'
import {pair,quantile,report,pool} from '../metrics.mjs'
import {pack} from '../percussion/forecast.mjs'
import {attachResponse} from '../../../../src/music/hit-response.ts'
import {classify} from '../../../../src/music/transients.ts'

const [root,path]=process.argv.slice(2)
const lock=join(import.meta.dirname,'../percussion/DECISION.json')
const registry=unseal(lock)
const reference=registry.methods[registry.primary],model=attachResponse(reference)
const raw=unseal(join(root,'registered-predicted.json'))
const dense=unseal(join(root,'stress.json'))
assert.equal(sha(file(lock)),dense.lock)
assert.equal(sha(file(lock)),raw.lock)
const manifest={},panels={}
for(const id of ['density-check','select','first-validation','broad-validation']){
 const p=join(root,id),meta=unseal(p+'.json'),samples=file(p+'.f32')
 assert.equal(meta.fold,'validation')
 assert.equal(meta.width,143)
 assert.equal(sha(samples),meta.digest)
 const difficult=id==='density-check'
 const expected=difficult?dense.rows:raw.observations[id].results
 const source=sha(file(p+'.json'))
 assert.equal(source,difficult?dense.input:raw.inputs[id])
 const y=new Float32Array(samples.buffer,samples.byteOffset,samples.length/4)
 assert.ok(y.every(Number.isFinite))
 const trial=meta.rows.map(({offset,n,duration},i)=>{
    const inputs=Array.from({length:n},(_,j)=>{
       const first=(offset+j)*144
       return {frame:y[first],values:y.subarray(first+1,first+144)}
    })
    const probability=inputs.map(o=>model(o.values))
    const result=pack(classify(inputs,duration,model,reference.cuts))
    assert.deepEqual(result,expected[i].candidate)
    return {duration,inputs,probability,result}
 })
 const label=unseal(p+'-truth.json')
 assert.equal(label.prior,source)
 const tags=label.labels
 manifest[id]={source,truth:sha(file(p+'-truth.json')),trials:trial.length,proposals:trial.reduce((s,t)=>s+t.inputs.length,0)}
 const curves=Array.from({length:3},()=>[])
 const buckets={}
 function record(key,code,v,raw,contrast,freq,known){
    const row=buckets[key]??={matched:0,absent:0,invalid:0,weak:0,cutoff:0,suppression:0,collision:0,
          close:0,total:0,magnitudes:{},probe:{}}
    row.total++
    row[code]++
    row.close+=+known
    if(code==='absent'||code==='invalid')return
    const values=row.magnitudes[code]??=[]
    values.push(v)
    const group=row.probe[code]??={contrast:[],rise:[],flux:[]}
    group.contrast.push(contrast)
    group.rise.push(raw)
    group.flux.push(freq)
 }
 const tol=.0500001
 for(const [i,t] of trial.entries()){
   const tag=tags[i]
   assert.equal(meta.rows[i].seed,tag.seed)
   for(let k=0;k<3;k++){
      const name=['kick','snare','cymbal'][k]
      const truth=tag.truth.filter(e=>e[0]===k).map(e=>e[1]).sort((a,b)=>a-b)
      const actual=t.result.filter(e=>e[0]===k).map(e=>e[1])
      const heard=new Set(pair(truth,actual,.05).matches.map(q=>q.i))
      for(const [j,at] of truth.entries()){
         const options=t.inputs.map((v,q)=>({d:Math.abs(v.frame/200-at),p:t.probability[q][k],v:v.values})).filter(o=>o.d<=tol)
         const valid=options.filter(o=>Number.isFinite(o.p)&&o.v.length===143&&o.v.some(x=>x!==0))
         const v=Math.max(0,...valid.map(o=>o.p))
         const code=heard.has(j)?'matched':!options.length?'absent':!valid.length?'invalid':
             v<.10?'weak':v<reference.cuts[k]?'cutoff':actual.some(s=>Math.abs(s-at)<=tol)?'collision':'suppression'
         const bands=[[0,1],[2,3],[4,5]][k]
         const raw=Math.max(0,...valid.flatMap(o=>bands.map(b=>o.v[b*6])))
         const contrast=Math.max(0,...valid.flatMap(o=>bands.map(b=>o.v[b*6+1])))
         const flux=Math.max(0,...valid.map(o=>o.v[41+18+8+[0,2,3][k]]))
         const paired=tag.truth.some(([f,a])=>f!==k&&Math.abs(at-a)<=tol)
         const small=tag.actors?.some(o=>o.kind===k&&Math.abs(o.time-at)<.00001&&o.level<=.15)
         for(const group of ['total',name,...(paired?['simultaneous']:[]),...(small?['lowLevel']:[]),
            ...(['quiet','masked'].includes(tag.mode)?['masked']:[])]){
            record(group,code,v,raw,contrast,flux,options.some(o=>o.d<=.023))
         }
      }
   }
 }
 for(const v of Object.values(buckets)){
    for(const [code,found] of Object.entries(v.magnitudes)){
       v.magnitudes[code]=[.1,.5,.9].map(q=>quantile(found,q))
       for(const key of ['contrast','rise','flux'])v.probe[code][key]=quantile(v.probe[code][key])
    }
 }
 for(const cut of [.0125,.025,.05,.10,.15,.20,.25,.30,.35,.40,.45,.50,.55,.60,.65,.7,.75,.80,.85,.90,.925,.95,.975,null]){
    const scores=[[],[],[]],absent=[0,0,0]
    for(const [i,t] of trial.entries()){
       let j=0
       const result=pack(classify(t.inputs,t.duration,()=>t.probability[j++],cut===null?reference.cuts:[cut,cut,cut]))
       for(let k=0;k<3;k++){
          const truth=tags[i].truth.filter(e=>e[0]===k).map(e=>e[1]).sort((a,b)=>a-b)
          const b=result.filter(e=>e[0]===k).map(e=>e[1])
          if(!tags[i].truth.length)absent[k]+=b.length
          scores[k].push(pair(truth,b,.05))
       }
    }
    for(let k=0;k<3;k++)curves[k].push({cut:cut??reference.cuts[k],registered:cut===null,
        ...report(pool(scores[k])),negative:absent[k]})
 }
 const registered=curves.map(r=>r.at(-1))
 const v=buckets.total
 assert.equal(v.matched,registered.reduce((z,g)=>z+g.hits,0))
 assert.equal(v.total,registered.reduce((z,g)=>z+g.reference,0))
 panels[id]={buckets,curves}
 for(const [k,r] of Object.entries(buckets)){
    console.log(id,k,...['total','matched','absent','invalid','weak','cutoff','suppression','collision','close'].map(f=>r[f]))
 }
}
seal(path,{reference:sha(file(lock)),manifest,panels,script:sha(file(new URL(import.meta.url)))})
