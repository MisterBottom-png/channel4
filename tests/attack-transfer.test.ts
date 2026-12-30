import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {attachResponse,responseWeights,type HitResponse} from '../src/music/hit-response.ts'
import {shapeInputs,SHAPE} from '../src/music/hit-shape.ts'
import {checksum} from '../src/music/integrity.ts'
import {collectInput} from '../src/music/tiles.ts'
import {events,paired} from '../scripts/research/listening/percussion/attacks.mjs'
import {render} from '../scripts/research/listening/percussion/density.mjs'

const attack=():HitResponse=>{
   const bytes=Buffer.alloc(37)
   bytes.writeInt8(10,0)
   bytes.writeInt8(-5,1)
   bytes.writeFloatLE(.125,2)
   bytes.writeFloatLE(-.25,6)
   ;[12,0,-12].forEach((q,i)=>{
      bytes.writeInt8(q,10+i)
      bytes.writeFloatLE(.125,13+4*i)
      bytes.writeFloatLE(.25*i,25+4*i)
   })
   return {
     head:{precision:'i8',inputs:[0,SHAPE-1],hidden:1,digest:checksum(bytes),
         bytes:bytes.length,coefficients:bytes.toString('base64')},
     curve:[[1,0],[.5,-1],[1,.5]],cuts:[.4,.4,.4]
   }
}

test('Per-output INT8 scales decode correctly despite unaligned bias and negative bytes',()=>{
  const model=attack()
  const run=attachResponse(model)
  assert.deepEqual(Array.from(responseWeights(model.head)),[1.25,-.625,-.25,1.5,0,-1.5,0,.25,.5])
  const x=new Float32Array(SHAPE)
  x[0]=.5
  x[SHAPE-1]=.25
  const p=Math.tanh(.625-.625*.25-.25)
  const expected=[1.5*p,.125-1,1-1.5*p].map(t=>1/(1+Math.exp(-t)))
  assert.deepEqual(run(x),expected)
  const a=run(new Float32Array(SHAPE))
  assert.notDeepEqual(a,expected)
  assert.deepEqual(run(x),expected)
  assert.throws(()=>run(new Float32Array(41)))
  for(const field of [{hidden:0},{hidden:1.75},{inputs:[9,9]},{inputs:[10,8]},
       {inputs:[0,SHAPE]},{bytes:99},{digest:checksum(new Uint8Array(37))},{precision:'none'}])
    assert.throws(()=>responseWeights({...model.head,...field}))
  assert.throws(()=>attachResponse({...model,cuts:[.5,.5,0]}))
  assert.throws(()=>attachResponse({...model,curve:[[1,0],[0,2],[1,1]]}))
})

test('Unmatched simultaneous labels, absent drums, repeats and their time denominators stay distinct',()=>{
  const trueEvents=[{duration:2,truth:[[0,.1],[1,.1],[1,.2]]},
    {duration:1,truth:[],actors:[{kind:3,time:.45},{kind:6,time:.11}]}]
  const calls=[[[0,.1],[0,.105],[2,.1],[1,.15]],[[1,.46],[2,.22]]]
  const x=events(trueEvents,calls)
  assert.equal(x.body.total.hits,2)
  assert.equal(x.body.total.extra,4)
  assert.equal(x.body.total.missed,1)
  assert.equal(x.body.total.f1,4/9)
  assert.equal(x.body.per[1].hits,1)
  assert.equal(x.body.extraPerMinute,80)
  assert.equal(x.body.missing.rate,120)
  assert.equal(x.confusion.piano.wrong[1],1)
  assert.equal(x.confusion.unattributed.wrong[2],1)
  assert.equal(events(trueEvents,calls,.025).body.total.hits,1)
  assert.deepEqual(paired(x.trial,x.trial,200),[0,0])
  assert.throws(()=>events(trueEvents,calls.slice(0,1)))
})

test('Continuous interference has finite nonzero air, correctly timed attacks and no missing features',()=>{
  const stock=[0,1,2].flatMap(kind=>['rusty','unruly'].map(name=>({
    kind,name,x:Float32Array.from({length:8200},(_,i)=>Math.exp(-i*.001)*Math.sin(i*(.05+kind)))
  })))
  for(const block of [0,14]){
    const {x,truth}=render(stock,81501+block,'train',block)
    assert.equal(truth.length===0,!block)
    assert.ok(truth.every(([,t]:number[])=>t>=0&&t<x.length/48000))
    assert.ok(x.every(Number.isFinite))
    const {pcm,air}=collectInput(x)
    const peaks=shapeInputs(pcm,12000,air)
    assert.ok(peaks.length>10)
    assert.ok(peaks.every(p=>p.values.every(Number.isFinite)))
  }
})
