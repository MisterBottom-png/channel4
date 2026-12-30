import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {collectInput} from '../src/music/tiles.ts'
import {shapeInputs,shapeSteps,SHAPE} from '../src/music/hit-shape.ts'
import {INPUTS,transientInputs} from '../src/music/transients.ts'
import {run} from '../src/music/pass.ts'

function caseSignal(n:number){
  const x=new Float32Array(n)
  let r=87311
  for(let i=0;i<n;i++){
     r=1664525*r+1013904223>>>0
     const f=i%8641,t=f/48000
     x[i]=Math.exp(-t*36)*(.7*Math.sin(2*Math.PI*181*t)+.18*(r/2**31-1))
  }
  return x
}
test('Expanded candidate context keeps every earlier feature, time and boundary',()=>{
  for(const n of [4,28,239,482,2049,41611,96001]){
    const {pcm,air}=collectInput(caseSignal(n))
    const reference=transientInputs(pcm,12000,air)
    const trace:number[]=[]
    const next=run(shapeSteps(pcm,12000,air),p=>trace.push(p))
    assert.ok(trace.every((p,i)=>p>=0&&p<=1&&(!i||trace[i-1]<=p)))
    assert.equal(next.length,reference.length)
    for(const [i,t] of next.entries()){
      assert.equal(t.frame,reference[i].frame)
      assert.equal(t.values.length,SHAPE)
      assert.deepEqual(t.values.slice(0,INPUTS),reference[i].values)
      assert.ok(t.values.slice(INPUTS).every(x=>Number.isFinite(x)&&x>=0&&x<=1))
    }
    assert.deepEqual(shapeInputs(pcm,12000,air),next)
  }
  const {pcm,air}=collectInput(new Float32Array(9600))
  assert.deepEqual(shapeInputs(pcm,12000,air),[])
})
test('Local harmonicity responds to periodic pulses and abstains on invalid rates',()=>{
  const x=caseSignal(48000),{pcm,air}=collectInput(x)
  const rows=shapeInputs(pcm,12000,air)
  assert.ok(rows.some(t=>t.values[SHAPE-12]>.6))
  assert.throws(()=>shapeInputs(pcm,16000,air))
})
