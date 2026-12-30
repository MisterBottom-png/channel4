/** Independent path parity. The actual asset and cooperative production
 * generator must reproduce every reported boundary and every logit hash.
 * Never use reference annotations, fitted offsets or post-hoc corrections. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {roster} from './edges-input.mjs'
import {binary} from './hierarchy-held.mjs'
import {openForm,formPairSteps} from '../../../src/music/form-pair.ts'
import {run} from '../../../src/music/pass.ts'

const [root,base,asset,registry,out,...runs]=process.argv.slice(2)
const packed=JSON.parse(file(asset)),plan=JSON.parse(file(registry))
const kernel=JSON.parse(file('engine/instruments.json')).model
const live=openForm(packed,kernel),cpu=openForm(packed)
const rows=[],id=plan.release
assert.ok(!cpu.head.simd&&live.head.simd)
for(const src of runs){
 const results=unseal(src)
 const {group,lineage}=results
 assert.equal(lineage.registry,sha(file(registry)))
 const {records,descriptor,rate}=roster(root,base,group)
 assert.equal(records.length,results.rows.length)
 for(const [i,t] of results.rows.entries()){
   const x=descriptor(records[i])
   assert.equal(sha(x),t.hash)
   const trace=t.traces[id]
   const time=performance.now()
   let prev=0
   const response=run(formPairSteps(x,rate,live),fraction=>{
     assert.ok(prev<=fraction&&fraction<=1)
     prev=fraction
   })
   const elapsed=performance.now()-time
   assert.equal(prev,1)
   assert.deepEqual(response.borders,t.sets[id+'/chosen'])
   const a=binary(response)
   assert.equal(a.v,trace.v)
   assert.equal(a.r,trace.r)
   assert.equal(a.arg,trace.arg)
   let slow=null
   if(i%20===0){
     const begin=performance.now()
     const b=run(formPairSteps(x,rate,cpu))
     slow=performance.now()-begin
     assert.deepEqual(response,b)
   }
   rows.push({id:t.id,group,n:response.borders.length,elapsed,scalar:slow,seconds:t.seconds})
   if(i%30===0)console.log(group,i)
 }
}
const code={}
for(const n of ['form-pair','structure-net','form-input','form-detail','form-intervals','form-peaks','matrix'])
 code[n]=sha(file('src/music/'+n+'.ts'))
seal(out,{driver:sha(file(new URL(import.meta.url))),asset:sha(file(asset)),parameters:packed.digest,code,
 model:id,rows,forecasts:runs.map(p=>sha(file(p)))})
console.log(id,rows.length,'exact. Scalar comparisons',rows.filter(r=>r.scalar!=null).length)
