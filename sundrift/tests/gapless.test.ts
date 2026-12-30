import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync as file } from 'node:fs'
import { keptFrames,timingTag } from '../src/music/mp3.ts'

test('Xing and Info priming is corrected only for complete padded MPEG-1 decodes',()=>{
  const included=file('assets/afterglow.mp3')
  const tag=timingTag(included)
  assert.deepEqual(tag,{rate:48000,frames:4376,delay:576,padding:576})
  assert.deepEqual(keptFrames(tag,5041152,48000),{skip:1105,count:5040000})
  assert.equal(keptFrames(tag,5040000,48000),undefined)
  assert.equal(keptFrames(tag,5040000+1000,48000),undefined)
  // The original Info tag is sufficient. The game archive omits the test recording.
  assert.deepEqual(timingTag(file('tests/fixtures/ember-header.bin')),{rate:48000,frames:2168,delay:576,padding:960})
  assert.equal(timingTag(included.subarray(44))?.frames,tag.frames)
})

test('MP3 timing follows the original sample rate through resampling, within four output samples',()=>{
  const tag={rate:44100,frames:292,delay:576,padding:1398}
  const out=keptFrames(tag,366132,48000)!
  assert.equal(out.skip,1203)
  assert.equal(out.count,Math.round((292*1152-576-1398)*48000/44100))
  assert.equal(keptFrames(tag,out.count,48000),undefined)
  assert.deepEqual(keptFrames(tag,366134,48000),out)
  assert.equal(keptFrames(tag,366143,48000),undefined)
})

test('Absent, truncated and inconsistent MP3 metadata never imply a cut',()=>{
  const frame=file('assets/afterglow.mp3').subarray(0,512)
  for(let n=0;n<224;n++)assert.equal(timingTag(frame.subarray(0,n)),undefined)
  for(const [a,b] of [[6,128],[44,0],[45,241],[46,12],[80,0],[87,0],[200,0]]){
    const changed=Uint8Array.from(frame)
    changed[a]=b
    assert.equal(timingTag(changed),undefined)
  }
  const clipped=Uint8Array.from(frame)
  clipped.fill(0,221,224)
  assert.equal(timingTag(clipped),undefined)
  assert.equal(timingTag(new Uint8Array(0)),undefined)
  assert.equal(keptFrames(undefined,96000,48000),undefined)
})
