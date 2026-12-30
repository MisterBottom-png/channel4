import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync as file } from 'node:fs'
import { createHash } from 'node:crypto'
import { checksum } from '../src/music/integrity.ts'
import { cacheEntry,readCache } from '../src/music/cache.ts'
import { allowPlayback,allowSource,inspectSize,limits,TrackLimit } from '../src/music/limits.ts'
import { localHits, unpackHead } from '../src/music/hits.ts'
import head from '../engine/hits.json' with { type:'json' }
import { transientHead } from '../src/music/hit-model.ts'
import { classify } from '../src/music/transients.ts'
import { prepare,prepareSteps } from '../src/prepare.ts'
import { cooperate,run } from '../src/music/pass.ts'
import { inputTiles,collectInput } from '../src/music/tiles.ts'
import { chordControl } from '../scripts/research/listening/harmony-probes.mjs'
import { accentSignal } from './signals.ts'
const buffer=(path:string)=>new Uint8Array(file(path)).buffer
test('Cache entries require exact input, frames, model and activation bytes, even without SubtleCrypto',async()=>{
  const bytes=buffer('assets/afterglow.mp3')
  assert.equal(checksum(new Uint8Array(bytes)),createHash('sha256').update(new Uint8Array(bytes)).digest('hex'))
  const entry=await cacheEntry(bytes)
  assert.ok(entry)
  new Uint8Array(bytes)[361]^=1
  assert.equal(await cacheEntry(bytes),undefined)
  const blob=buffer('engine/library.bin')
  const e=await readCache(entry,entry.frames,blob)
  assert.ok(e.beat.length===entry.length&&e.bar.length===entry.length)
  await assert.rejects(readCache(entry,entry.frames+1,blob))
  await assert.rejects(readCache({...entry},entry.frames,blob))
  new Uint8Array(blob)[blob.byteLength-1]^=1
  await assert.rejects(readCache(entry,entry.frames,blob))
  await assert.rejects(readCache(entry,entry.frames,blob.slice(0,20)))
})
test('Local transient weights reject truncation, corruption and nonfinite thresholds',()=>{
  const weights=unpackHead(head)
  assert.ok(weights.every(Number.isFinite))
  assert.throws(()=>unpackHead({...head,data:head.data.slice(4)}))
  assert.throws(()=>unpackHead({...head,data:(head.data[0]==='A'?'B':'A')+head.data.slice(1)}))
  assert.throws(()=>unpackHead({...head,thresholds:[0,1,NaN]}))
  assert.throws(()=>unpackHead({...head,thresholds:head.thresholds.map(v=>v-.02)}))
  const rows=Array.from({length:45},(_,i)=>({frame:i*4,values:Float32Array.from({length:41},(_,k)=>.15+.5*Math.sin(i+k))}))
  const reference=new Float16Array(Buffer.from(head.data,'base64').toJSON().data.length/2)
  new Uint8Array(reference.buffer).set(Buffer.from(head.data,'base64'))
  assert.deepEqual(Array.from(weights),Array.from(reference))
  assert.deepEqual(localHits(rows,1),classify(rows,1,transientHead(reference,head.width),head.thresholds))
})
test('Cooperative fallback has the same output as the worker including real verifier, and yields during analysis',async()=>{
  const pcm=accentSignal([{meter:3,bpm:121,bars:9}]).samples
  const chart=prepare(pcm,12000)
  const progress:number[]=[]
  const result=run(prepareSteps(pcm,12000),x=>progress.push(x))
  assert.ok(progress.every((x,i)=>x>=0&&x<=1&&(!i||x>=progress[i-1])))
  assert.deepEqual(result,chart)
  const source=new AbortController()
  let turns=0
  const other=await cooperate(prepareSteps(pcm,12000),source.signal,()=>turns++,1)
  assert.deepEqual(other,chart)
  assert.ok(turns>1)
  let steps=0
  const abort=()=>{if(++steps===2)source.abort()}
  await assert.rejects(cooperate(prepareSteps(pcm,12000),source.signal,abort,0),{name:'AbortError'})
  assert.equal(steps,2)
  const left=pcm.slice()
  const controller=new AbortController()
  await assert.rejects(cooperate(inputTiles(pcm,pcm,true,1),controller.signal,()=>controller.abort(),0),{name:'AbortError'})
  assert.deepEqual(left,pcm)
})
test('Bounds disclose excessive source, decoded duration and multichannel costs without truncating accepted songs',()=>{
  const small=limits(2),phone=limits(8,true),desktop=limits()
  assert.throws(()=>allowSource(101*1024**2,small),TrackLimit)
  allowPlayback(660,2,desktop)
  allowPlayback(660,2,phone)
  assert.throws(()=>allowPlayback(660,2,small),TrackLimit)
  assert.throws(()=>allowPlayback(660,8,phone),TrackLimit)
  assert.throws(()=>allowPlayback(4800,2,desktop),TrackLimit)
  const wave=new ArrayBuffer(3000),v=new DataView(wave)
  v.setUint32(0,0x52494646);v.setUint32(8,0x57415645);v.setUint32(12,0x666d7420)
  v.setUint32(16,16,true);v.setUint16(22,2,true);v.setUint32(24,48000,true);v.setUint16(32,4,true)
  v.setUint32(36,0x64617461);v.setUint32(40,2900,true)
  assert.throws(()=>inspectSize(wave,{...desktop,seconds:.002}),TrackLimit)
})
test('Tonal family is invariant to an inversion and can abstain on a pitch or noisy material',()=>{
  for(const kind of ['triad','invert','noise','single']){
    const {x,ref}=chordControl(115,kind)
    const {chord,tuningCents}=prepare(x,12000).listening.layers.chords
    const code=kind==='single'||kind==='noise'?-1:ref.code
    assert.ok(chord.code.filter(c=>c===code).length>chord.code.length*.85)
    if(code>=0)assert.ok(Math.abs(tuningCents-100*ref.detune)<18)
  }
  const tone=Float32Array.from({length:48000*3},(_,i)=>.3*Math.sin(i*.05))
  const {pcm,air}=collectInput(tone)
  const {listening}=prepare(pcm,12000,undefined,air)
  assert.equal(listening.layers.detail,'shared')
  assert.ok(listening.layers.highBand&&listening.layers.width)
})
