/** node --no-warnings --test scripts/research/listening/t7/t7.test.mjs */
import test from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {checksum} from '../../../../src/music/integrity.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {transientInputs} from '../../../../src/music/transients.ts'
import {load} from './detector.ts'
import {program} from './bench-entry.ts'
import {bands,planes} from './lens.ts'
import {run} from '../../../../src/music/pass.ts'
const frozen=JSON.parse(file(new URL('frozen.json',import.meta.url),'utf8')),spec=frozen.models[frozen.primary]
const bytes=new Uint8Array(file(new URL(spec.file,import.meta.url))),t7=load(bytes),{l,r}=program(12),short=e=>e.map(e=>[e.kind,e.peak])
test('the complete file is within the limit and is the frozen one',()=>{assert.ok(bytes.length<=10000);assert.equal(checksum(bytes),spec.sha256)})
test('T6 is untouched',()=>assert.equal(checksum(new Uint8Array(file(new URL('../triple/candidate.json',import.meta.url)))),frozen.code['../triple/candidate.json']))
test('every damaged, shortened or extended file is refused',()=>{
 for(let i=0;i<bytes.length;i++){const b=bytes.slice();b[i]^=1<<(i%8);assert.throws(()=>load(b))}
 assert.throws(()=>load(bytes.subarray(0,-1)));assert.throws(()=>load(Uint8Array.from([...bytes,0])));assert.throws(()=>load(new Uint8Array(10001)));assert.throws(()=>load(new Uint8Array(0)))
})
test('events use unchanged T6 candidates, or stay clear of all of them',()=>{
 const {pcm,air}=collectInput(l,r),at=transientInputs(pcm,12000,air).map(c=>c.frame),e=t7.detect(l,r)
 assert.ok(e.length>40&&e.every(e=>{const f=Math.round(e.peak*200);return at.includes(f)||at.every(a=>Math.abs(a-f)>t7.gap)}))
 assert.ok(e.every((x,i)=>!i||x.peak>=e[i-1].peak)&&e.every(x=>x.start<=x.peak&&x.end>=x.peak&&x.strength>=0&&x.strength<=1))
})
test('repeat runs agree exactly and the input is not modified',()=>{const a=l.slice(),x=t7.detect(l,r);assert.deepEqual(t7.detect(l,r),x);assert.deepEqual(l,a)})
test('silence, very short input and a steady tone give no events',()=>{
 for(const n of [4,480,48000])assert.deepEqual(t7.detect(new Float32Array(n)),[])
 assert.ok(t7.detect(Float32Array.from({length:96000},(_,i)=>.3*Math.sin(i*.0576)*Math.min(1,i/9600))).length<=1)
})
test('level change of 12 dB keeps the decisions',()=>{const q=x=>x.map(v=>v/4),a=short(t7.detect(l,r)),b=short(t7.detect(q(l),q(r)));assert.ok(b.filter(e=>a.some(x=>x[0]===e[0]&&x[1]===e[1])).length>=.99*Math.max(a.length,b.length))})
test('opposite polarity in one channel keeps the spectrum',()=>{
 const f=(a,b)=>{const s=run(bands(a,b));return planes(s.n,s.mag).x},x=f(l,l),y=f(l,l.map(v=>-v));let worst=0
 for(let i=0;i<x.length;i++)worst=Math.max(worst,Math.abs(x[i]-y[i]))
 assert.ok(worst<1e-4,String(worst))
})
