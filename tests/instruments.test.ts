import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {run} from '../src/music/pass.ts'
import {COLOR,GLOBAL,LOCAL} from '../src/music/color.ts'
import {activityModel} from '../src/music/recognition.ts'
import {MIX,SLOT,READOUT,timbreSteps} from '../src/music/timbre.ts'
import {instruments,level,partSteps,tables} from '../src/music/parts.ts'
import {conduct} from '../src/music/performance.ts'
import packed from '../engine/instruments.json' with {type:'json'}

test('The local activity kernel and scalar decoder agree over irregular seams and short input',()=>{
  const deployed=activityModel(packed)
  const scalar=activityModel(packed,true)
  const missing=activityModel({...packed,model:{...packed.model,program:''}})
  assert.equal(missing.model.simd,false)
  const input=Int8Array.from({length:COLOR*521},(_,i)=>(i*31+Math.floor(i/48)*17)%255-127)
  for(const n of [1,20,257,521]){
    const x=input.slice(0,COLOR*n)
    const result=run(timbreSteps(x,deployed.model))
    assert.ok(result.some(k=>k!==0))
    assert.deepEqual(run(timbreSteps(x,scalar.model)),result)
    assert.deepEqual(run(timbreSteps(x,missing.model,17)),result)
    assert.deepEqual(run(timbreSteps(x,deployed.model,128)),result)
  }
  assert.throws(()=>activityModel({...packed,model:{...packed.model,gaps:[1,3,7]}}))
  assert.throws(()=>activityModel({...packed,model:{...packed.model,data:packed.model.data.slice(4)}}))
  const policy=structuredClone(packed.policy)
  policy[1].high--
  assert.throws(()=>activityModel({...packed,policy}))
  assert.throws(()=>run(timbreSteps(input,scalar.model,257)))
})

function lab(voice=false){
  const n=250
  const values=new Uint8Array(n*READOUT)
  const inputs=new Int8Array(n*COLOR)
  const policy=tables(Array.from({length:17},()=>({ab:[1,0],op:107,high:192})))
  const onset=new Float32Array(4*n)
  onset[17]=.82;onset[475]=.85
  for(let f=4;f<n-4;f++){
    const i=READOUT*f
    inputs[f*COLOR]=20
    const put=(k:number,j:number,p:number)=>{
      values[i+k]=p;values[i+16+k]=p
      if(f===4||f===119)values[i+8+k]=p
      const m=f*COLOR+GLOBAL+LOCAL*j
      inputs[m+16]=inputs[m+19]=127
      values[i+MIX+j*SLOT+k]=p
      values[i+MIX+j*SLOT+8]=250
    }
    if(f<135)put(2,0,238)
    if(f>=119)put(4,1,242)
    if(f>80&&f<167)put(0,2,162)
    if(voice)put(5,3,246)
  }
  const parts=run(partSteps(n,[],onset,n/25,{values,inputs,policy}))
  const fill=(k:number)=>new Float32Array(n).fill(k)
  const l={leadActivity:{sustain:fill(.83)},bassActivity:{sustain:fill(.05)},tonal:fill(.92),lead:{direction:fill(.28)}}
  const phrases=[{start:0,end:4.7},{start:4.7,end:10}]
  const perf=run(conduct(parts,l,phrases,new Float32Array(1000).fill(.8),10))
  return {parts,perf}
}
test('An overlapping entrance does not silence the other part or force a label on a weak bass',()=>{
  const {parts,perf}=lab()
  assert.deepEqual(parts.lanes.map(k=>k.instrument),[...instruments])
  for(const i of [2,4])assert.ok(level(parts.lanes[i].sustain,5)>.74)
  assert.ok(parts.lanes[0].sustain[121]>0)
  assert.ok(parts.entries.some(e=>e.instrument==='bass'&&!e.confirmed))
  const strings=parts.entries.find(e=>e.instrument==='strings')!
  assert.equal(strings.peak,4.75)
  assert.ok(strings.confirmed)
  assert.equal(parts.experimental?.part[121*4+1],4)
  assert.deepEqual(perf.phrases.map(x=>x.leader),['piano','strings'])
  assert.deepEqual(perf.handovers.map(h=>[h.from,h.to]),[['piano','strings']])
  assert.ok(Math.abs(perf.handovers[0].time-5)<.44)
  assert.ok(perf.flight[13]>.4)
  assert.ok(perf.change.some(q=>q>.25))
})
test('No singing confidence, including a false certainty, can change movement or claim a singer',()=>{
  const a=lab(),b=lab(true)
  assert.ok(b.parts.experimental!.voice[124*4+3]>238)
  assert.equal(b.parts.experimental!.part[124*4+3],255)
  assert.ok(!b.parts.entries.some(q=>q.instrument==='vocals'&&q.confirmed))
  assert.deepEqual(a.perf,b.perf)
})
test('Retain simultaneous drums, absolute timing, unknown in silence and acoustic fallback',()=>{
  const hits=(['impact','strike','tick'] as const).map(kind=>({kind,peak:.613,start:.608,end:.733,evidence:.94,strength:.8,spread:.01}))
  const a=run(partSteps(100,hits,new Float32Array(400),4))
  assert.equal(a.experimental,null)
  for(const k of [6,7,8]){
    const lane=a.lanes[k]
    assert.ok(level(lane.confidence,.613)>.9)
    assert.ok(level(lane.prominence,.68)>0)
    assert.equal(level(lane.sustain,1.35),0)
    assert.ok(lane.onset[15]>0)
  }
  const base=activityModel(packed)
  const data={values:new Uint8Array(100*READOUT).fill(255),inputs:new Int8Array(100*COLOR),policy:base.policy}
  const silence=run(partSteps(100,[],new Float32Array(400),4,data))
  assert.ok(silence.lanes.every(v=>!v.confidence.some(Boolean)))
  assert.deepEqual(silence.entries,[])
})
