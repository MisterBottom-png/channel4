/** Extra negative stress, only after primary registration. Trials use
 * transition clocks and impulse generators independent of the test kits.
 * The score stage can run only on a complete prior prediction. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from '../inputs.mjs'
import {prepare} from './head.mjs'
import {SHAPE} from '../../../../src/music/hit-shape.ts'
import {pack} from './forecast.mjs'
import {slices,line} from './attacks.mjs'
const [root,spec,path,dest]=process.argv.slice(2)
const input=join(root,'density-check.json')
const meta=unseal(input)
const lock=sha(file(spec))
assert.equal(lock,sha(file(new URL('./DECISION.json',import.meta.url))))
assert.equal(meta.fold,'validation')
assert.equal(meta.source['density.mjs'],sha(file(new URL('./density.mjs',import.meta.url))))
assert.equal(meta.rows.length,112)
if(!dest){
 const {predictorsList}=prepare(root,spec,{hold:true})
 const buffer=file(join(root,'density-check.f32'))
 assert.equal(sha(buffer),meta.digest)
 const data=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.length/4)
 assert.equal(meta.width,SHAPE)
 assert.ok(data.every(Number.isFinite))
 let p=0
 const rows=meta.rows.map(({offset,n,duration})=>{
    assert.equal(p,offset)
    assert.ok(n>0)
    const inputs=Array.from({length:n},()=>{
       const j=(1+SHAPE)*p++
       return {frame:data[j],values:data.subarray(j+1,j+1+SHAPE)}
    })
    return Object.fromEntries(predictorsList.map(({id,infer})=>[id,pack(infer(inputs,duration))]))
 })
 assert.equal(meta.length,p)
 seal(path,{input:sha(file(input)),lock,rows,script:sha(file(new URL(import.meta.url)))})
}else{
 const pred=unseal(path)
 assert.equal(pred.input,sha(file(input)))
 assert.equal(pred.lock,lock)
 const truth=join(root,'density-check-truth.json')
 const raw=unseal(truth)
 assert.equal(raw.prior,pred.input)
 const tags=raw.labels.map((t,i)=>{
    const row=meta.rows[i]
    assert.equal(t.seed,row.seed)
    return {...t,duration:row.duration}
 })
 const scores=slices(tags,pred.rows,Object.keys(unseal(spec).methods))
 for(const [id,r] of Object.entries(scores))line('density-check',id,r)
 seal(dest,{truth:sha(file(truth)),pred:sha(file(path)),lock,scores})
}
