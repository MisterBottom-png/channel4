/** Evaluate the sealed decision on the same independent laboratory bank.
 * Every trial must replay identically. Holds no labels or recording data. */
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {run} from '../../../src/music/pass.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
import {transientInputs,classify} from '../../../src/music/transients.ts'
import {transientHead} from '../../../src/music/hit-model.ts'
import {seal,sha,unseal} from './inputs.mjs'
const [prior,basePath,modelPath,lockPath,dest]=process.argv.slice(2)
const before=unseal(prior),lock=unseal(lockPath)
assert.equal(sha(file(modelPath)),lock.code.model)
assert.equal(sha(file(basePath)),lock.code.prior)
const base=JSON.parse(file(basePath))
const old=transientHead(new Float16Array(new Uint8Array(Buffer.from(base.data,'base64')).buffer),base.width)
const {models}=JSON.parse(file(modelPath)),predict={}
for(const id of Object.keys(lock.cuts)){
  if(id==='old'||id==='signal')continue
  const key=id.replace(/(i8|f32|p\d+)$/,'')
  const m=models[key]
  const weights=id.endsWith('i8')?m.weights.map(k=>m.scale8*Math.round(k/m.scale8)):id.endsWith('f32')?new Float32Array(m.weights):new Float16Array(m.weights)
  const head=transientHead(weights,m.width)
  const w=id.startsWith(key+'p')?Number(id.slice(key.length+1))/100:1
  predict[id]=w===1?head:x=>{
    const a=old(x)
    return head(x).map((b,i)=>a[i]+w*(b-a[i]))
  }
}
const rows=[],sample=Buffer.alloc(before.frames*1920*4)
let pos=0
for await(const chunk of process.stdin){
 for(let q=0;q<chunk.length;){
   const n=Math.min(sample.length-pos,chunk.length-q)
   chunk.copy(sample,pos,q,q+n)
   q+=n;pos+=n
   if(pos!==sample.length)continue
   pos=0
   const ref=before.rows[rows.length]
   assert.equal(sha(sample),ref.pcm)
   const x=new Float32Array(sample.buffer,sample.byteOffset,sample.byteLength/4)
   const {pcm,air}=run(positionedInput(x,x))
   const inputs=transientInputs(pcm,12000,air)
   const seconds=pcm.length/12000
   const obs={old:classify(inputs,seconds,old,lock.cuts.old),signal:classify(inputs,seconds)}
   assert.deepEqual(obs.old,ref.hits)
   assert.deepEqual(obs.signal,ref.dsp)
   for(const [key,fn] of Object.entries(predict))obs[key]=classify(inputs,seconds,fn,lock.cuts[key])
   rows.push(Object.fromEntries(Object.entries(obs).map(([k,v])=>[k,v.map(x=>[x.kind,x.peak])])))
 }
}
assert.equal(pos,0);assert.equal(rows.length,before.rows.length)
seal(dest,{source:sha(file(prior)),lock:sha(file(lockPath)),predict:sha(file(new URL(import.meta.url))),rows})
console.log(rows.length,'matched bank probes')
