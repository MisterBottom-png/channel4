/** Prediction-only, read exact PCM from the original laboratory fixture.
 * Fail closed on any mismatch in PCM or in older control detections. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {seal,sha,unseal} from '../inputs.mjs'
import {run} from '../../../../src/music/pass.ts'
import {positionedInput} from '../../../../src/music/spatial.ts'
import {shapeInputs} from '../../../../src/music/hit-shape.ts'
import {prepare} from './head.mjs'
import {kinds} from '../bursts.mjs'
const [root,lock,dest]=process.argv.slice(2)
const {predictorsList,hash}=prepare(root,lock,{hold:true})
const path=join(root,'..','heldBank','input.json')
const previous=unseal(path),alt=unseal(join(root,'..','broad-bank.json'))
assert.equal(alt.source,sha(file(path)))
assert.equal(previous.rows.length,540)
const sample=Buffer.alloc(previous.frames*1920*4)
let pos=0
const rows=[]
for await(const chunk of process.stdin){
 for(let q=0;q<chunk.length;){
   const n=Math.min(sample.length-pos,chunk.length-q)
   chunk.copy(sample,pos,q,q+n)
   q+=n;pos+=n
   if(pos!==sample.length)continue
   pos=0
   const ref=previous.rows[rows.length]
   assert.equal(sha(sample),ref.pcm)
   const x=new Float32Array(sample.buffer,sample.byteOffset,sample.length/4)
   const {pcm,air}=run(positionedInput(x,x))
   const inputs=shapeInputs(pcm,12000,air)
   const seconds=pcm.length/12000
   const row={}
   for(const {id,infer} of predictorsList){
      const v=infer(inputs,seconds)
      if(id==='old')assert.deepEqual(v,ref.hits)
      if(id==='signal')assert.deepEqual(v,ref.dsp)
      if(id==='initial')assert.deepEqual(v.map(e=>[e.kind,e.peak]),alt.rows[rows.length].both28i8)
      row[id]=v.map(e=>[kinds.indexOf(e.kind),e.peak])
   }
   rows.push(row)
 }
}
assert.equal(pos,0)
assert.equal(rows.length,540)
seal(dest,{source:sha(file(path)),lock:hash,script:sha(file(new URL(import.meta.url))),rows,seconds:sample.length/(4*48000)})
console.log(rows.length,'out of 540 identical, three prior controls reproduced')
