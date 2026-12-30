/** Predict on a sealed feature stream. No imports of targets or
 * annotations. A blind run requires the registered artifact. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from '../inputs.mjs'
import {kinds} from '../bursts.mjs'
import {prepare} from './head.mjs'
import {SHAPE} from '../../../../src/music/hit-shape.ts'

export function pack(events){
 return events.map(t=>[kinds.indexOf(t.kind),t.peak])
}
const validation=['first-validation','broad-validation','noise-validation','select']
const tests=['first-reserve','broad-reserve','noise-reserve','hidden']
if(import.meta.main){
 const [root,lockPath,out,scope]=process.argv.slice(2)
 assert.ok(['dev','held'].includes(scope))
 const hold=scope==='held'
 const {hash,spec,predictorsList}=prepare(root,lockPath,{hold})
 const observations={},inputs={}
 for(const set of hold?tests:validation){
    const src=join(root,set+'.json')
    const meta=unseal(src)
    inputs[set]=sha(file(src))
    if(!hold)assert.equal(inputs[set],spec.inputs[set][0])
    assert.equal(meta.fold,hold?set==='hidden'?'blind':'reserve':'validation')
    assert.equal(meta.links.set,set)
    assert.equal(meta.width,SHAPE)
    for(const [key,d] of Object.entries(meta.code)){
       assert.equal(sha(file(key==='capture'?new URL('./capture.mjs',import.meta.url):'src/music/'+key+'.ts')),d)
    }
    const raw=file(join(root,set+'.f32'))
    assert.equal(sha(raw),meta.digest)
    const flat=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
    assert.equal(flat.length,meta.length*(1+SHAPE))
    assert.ok(flat.every(Number.isFinite))
    const results=[],prob=new Uint16Array(meta.length*3*predictorsList.length)
    let p=0,at=0
    for(const {offset,n,duration} of meta.rows){
      assert.equal(offset,at)
      const hits=Array.from({length:n},()=>{
         const j=(1+SHAPE)*at++
         return {frame:flat[j],values:flat.subarray(j+1,j+1+SHAPE)}
      })
      const values={}
      for(const {id,infer} of predictorsList){
         const prediction=infer(hits,duration,a=>{
            for(const z of a)prob[p++]=Math.round(z*65535)
         })
         values[id]=pack(prediction)
      }
      results.push(values)
    }
    assert.equal(p,prob.length)
    save(out+'.'+set+'.u16',prob,{flag:'wx'})
    observations[set]={results,calibration:sha(prob)}
    console.log(set,results.length,meta.length,predictorsList.length)
 }
 seal(out,{lock:hash,scope,inputs,observations})
}
