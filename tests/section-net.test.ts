import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {run} from '../src/music/pass.ts'
import {design,stamp,unpack,hierarchy} from '../src/music/structure-net.ts'
import {identifyForm,openForm,formPairSteps} from '../src/music/form-pair.ts'
import {intervalSteps} from '../src/music/form-intervals.ts'
import {legacyPolicy,harmonicPolicy} from '../src/music/model-policy.ts'
import {detailSteps,DETAIL} from '../src/music/form-detail.ts'
import activity from '../engine/instruments.json' with {type:'json'}
import legacy from '../engine/structure.json' with {type:'json'}
import intervals from '../src/music/boundary.json' with {type:'json'}

// Fixed finite weights. Grid data, never recordings or test labels.
function example(width=109,variant='state-dual-scales'){
  const config={width,hidden:16,version:1,variant,threshold:.65}
  const buffers:Buffer[]=[]
  for(const {input,output,gap} of design(config)){
    const w=Buffer.alloc(Math.ceil(input/8)*8*output*(gap?3:1)),b=Buffer.alloc(output*8)
    for(let i=0;i<w.length;i++)w.writeInt8((i*1771+27)%241-120,i)
    for(let i=0;i<output;i++){
      b.writeFloatLE(.00053,i*4)
      b.writeFloatLE(Math.sin(i)*.08,(output+i)*4)
    }
    buffers.push(w,b)
  }
  const doc={...config,data:Buffer.concat(buffers).toString('base64')}
  return {...doc,digest:stamp(doc)}
}
const primary=example(),secondary=example(69,'local')
const key={version:1,primary,secondary,mix:.25,method:'coherent',amount:.08,cutoff:.725}
const pack={...key,digest:identifyForm(key)}
test('structure settings, weights and historical thresholds are checked independently',()=>{
  assert.equal(legacyPolicy(legacy),true)
  assert.equal(legacyPolicy({...legacy,threshold:.84}),false)
  assert.equal(harmonicPolicy(intervals),true)
  assert.equal(harmonicPolicy({...intervals,stride:1}),false)
  for(const change of [{mix:.2},{amount:.35},{method:'analog'},{cutoff:.8},{primary:{...primary,threshold:.69}},
    {secondary:{...secondary,data:secondary.data.slice(16)}}])assert.throws(()=>openForm({...pack,...change}))
  const corrupt={...primary,data:primary.data.slice(8)}
  assert.throws(()=>unpack({...corrupt,digest:stamp(corrupt)}))
  assert.equal(openForm(pack,{...activity.model,kernel:'no kernel'}).head.simd,false)
})
test('overlapping context, final partial seconds and final short tiles are identical in JS and SIMD',()=>{
  const fast=unpack(primary,activity.model),plain=unpack(primary)
  assert.ok(fast.simd)
  const data=Float32Array.from({length:109*259},(_,i)=>Math.sin(i*.033)+Math.cos(i*.19))
  const a=hierarchy(fast,data)
  assert.deepEqual(hierarchy(plain,data,'int8',57),a)
  assert.deepEqual(hierarchy(fast,data,'int8',129),a)
  assert.deepEqual(hierarchy(fast,data,'split',61),hierarchy(plain,data,'split',128))
  assert.throws(()=>hierarchy(fast,data.slice(1)))
  assert.throws(()=>hierarchy(fast,data,'int8',0))
})
test('two structure predictors share the same frame clock, monotone progress and no state between songs',()=>{
  const bank=openForm(pack,activity.model)
  const x=Float32Array.from({length:12*1301},(_,i)=>i%12===Math.floor(i/300)%7?.94:.013)
  const transposed=x.map((_,i)=>x[i-i%12+(i+7)%12])
  const a=run(detailSteps(x,25)),b=run(detailSteps(transposed,25))
  assert.equal(a.length,Math.ceil(1301/6.25)*DETAIL)
  assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.001))
  const runLive=()=>{
    let last=0
    const r=run(formPairSteps(x,25,bank),v=>{assert.ok(v>=last&&v<=1);last=v})
    assert.equal(last,1)
    return r
  }
  const y=runLive()
  assert.equal(y.p.length,a.length/DETAIL)
  assert.equal(y.roles.length,7*y.p.length)
  assert.ok(y.p.every(p=>Number.isFinite(p)))
  const gap=run(formPairSteps(new Float32Array(12),25,bank))
  assert.deepEqual(gap.borders,[])
  assert.deepEqual(runLive(),y)
  assert.deepEqual(y,run(formPairSteps(x,25,openForm(pack))))
})
test('compatible structural peaks need a deep valley to form a close pair',()=>{
  const p=new Float32Array(140)
  const roles=new Float32Array(140*7).fill(1/7)
  const c=new Float32Array(12*140)
  const edges=()=>run(intervalSteps(p,roles,c,4,.65))
  assert.deepEqual(edges(),[])
  p[40]=.99;p[60]=.98
  assert.deepEqual(edges(),[10,15])
  p.fill(.6,41,60)
  assert.equal(edges().length,1)
  p.fill(0);p[47]=.999;p[54]=.98;p[8]=.999
  assert.equal(edges().length,1)
})

import {pairedModel,localContext,localForm,localFormSteps} from '../src/music/form-local.ts'
import packaged from '../engine/contexts.json' with {type:'json'}
test('Full mode selects the locked structural pair, with a working legacy and empty fallback',()=>{
  const ready=localContext()
  assert.ok(ready&&'head' in ready&&ready.aux)
  assert.equal(ready.mix,.25)
  assert.equal(ready.cutoff,.725)
  assert.equal(ready.method,'coherent')
  assert.throws(()=>pairedModel({...packaged,cutoff:.70}))
  assert.throws(()=>pairedModel({...packaged,secondary:{...packaged.secondary,data:packaged.secondary.data.slice(4)}}))
  const prior=localForm()
  assert.ok(prior)
  for(const n of [1,13,75,1960]){
    const x=Float32Array.from({length:12*n},(_,i)=>(i+i%8)**.5%1)
    const s=run(localFormSteps(x,25))
    assert.ok(s&&s.p.every(Number.isFinite)&&!('recovered' in s))
    assert.deepEqual(s,run(formPairSteps(x,25,openForm(packaged))))
    assert.equal(run(localFormSteps(x,25,null)),undefined)
    const back=run(localFormSteps(x,25,prior))
    assert.ok(back&&'recovered' in back&&back.recovered)
    assert.equal(s.p.length,back.p.length)
  }
})
