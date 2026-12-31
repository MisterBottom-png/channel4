/** Checks on the strict file. No test audio is read. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {checksum} from '../../../../../src/music/integrity.ts'
import {program} from '../bench-entry.ts'
import {load as before} from '../detector.ts'
import {load,TAIL} from './detector.ts'
const read=f=>new Uint8Array(file(new URL(f,import.meta.url))),frozen=JSON.parse(file(new URL('frozen.json',import.meta.url),'utf8')),bytes=read(frozen.models.strict.file),t7=load(bytes),{l,r}=program(20),key=e=>JSON.stringify(e)
test('the file is within 10,000 bytes and is the frozen one',()=>{assert.ok(bytes.length<=10000);assert.equal(checksum(bytes),frozen.models.strict.sha256)})
test('every damaged file is refused',()=>{for(let i=0;i<bytes.length;i++){const b=bytes.slice();b[i]^=1+i%255;assert.throws(()=>load(b))}assert.throws(()=>load(bytes.slice(0,-1)))})
test('the first T7 and T6 files are untouched',()=>{const f=JSON.parse(file(new URL('../frozen.json',import.meta.url),'utf8'));assert.equal(checksum(read('../t7.bin')),f.models.t7.sha256);assert.equal(checksum(read('../../triple/candidate.json')),f.code['../triple/candidate.json'])})
test('fewer calls than the first T7, repeatable, silence stays silent',()=>{const a=t7.detect(l,r);assert.equal(key(a),key(t7.detect(l,r)));assert.ok(a.length&&a.length<before(read('../t7.bin')).detect(l,r).length);assert.equal(t7.detect(new Float32Array(96000)).length,0)})
test('no hit in the last 40 ms, also when a sound is cut off',()=>{for(const s of [3.01,5.127,7.3338,9.9]){const n=Math.round(s*48000);assert.ok(t7.detect(l.slice(0,n),r.slice(0,n)).every(e=>e.peak<=s-.04),String(s))}assert.equal(TAIL,10)})
test('level changes keep the decisions',()=>{const q=x=>x.map(v=>v*.25),a=t7.detect(l,r).map(e=>e.kind+e.peak),b=t7.detect(q(l),q(r)).map(e=>e.kind+e.peak);assert.ok(a.filter(e=>b.includes(e)).length>=.99*Math.max(a.length,b.length))})
