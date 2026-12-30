import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {accentSignal} from './signals.ts'
import {binary,dataSteps} from '../src/music/assets.ts'
import {checksum} from '../src/music/integrity.ts'
import {overlap,poolSize} from '../src/music/limits.ts'
import {run} from '../src/music/pass.ts'
import {listenSteps,prepare,prepareSteps,resumeSteps,OBSERVED} from '../src/prepare.ts'

test('Standalone data is decoded at quartet boundaries and verified before use',async()=>{
  const a=file('engine/filter.bin')
  const sig=new AbortController()
  for(const n of [1,2,3,49151,49152,49153,98303,a.length]){
    const b=a.subarray(0,n)
    const url='data:application/octet-stream;base64,'+b.toString('base64')
    assert.deepEqual(Buffer.from(await binary(url,sig.signal,checksum(b))),b)
    await assert.rejects(binary(url,sig.signal,'wrong digest'),/integrity/)
  }
  assert.throws(()=>run(dataSteps('data:,xxx')))
  assert.throws(()=>run(dataSteps('data:application/octet-stream;base64,aaabz')))
  sig.abort()
  await assert.rejects(binary('data:;base64,AAAA',sig.signal),{name:'AbortError'})
})
test('Low memory, long tracks and two-core devices keep the sequential path',()=>{
  assert.equal(overlap(15,2,16),false)
  assert.equal(overlap(90,2,16),false)
  assert.equal(overlap(90,8,2),false)
  assert.equal(overlap(15.27,8,16),false)
  assert.equal(overlap(29.99,4,4,true),false)
  assert.equal(overlap(30,4,4,true),true)
  assert.equal(overlap(NaN,8,16),false)
  assert.equal(overlap(15,8,2),false)
  assert.equal(overlap(300,8,4,true),false)
  assert.equal(overlap(190,8,4,true),true)
  assert.equal(overlap(600,8,8),false)
  assert.equal(overlap(90,5),true)
})
test('The independent worker prefix accepts the final live or acoustic guide exactly once',()=>{
  const {samples,sr}=accentSignal([{meter:3,bpm:116,bars:7}])
  const live=Float32Array.from({length:Math.ceil(samples.length/sr*50)},(_,i)=>i%26===3?5:-9)
  for(const proof of [{beat:live,bar:live.map((x,i)=>i%78===3?x:-9)},undefined]){
    const plan=prepare(samples,sr,proof)
    const p:number[]=[],q:number[]=[]
    const heard=run(listenSteps(samples,sr),t=>p.push(t))
    assert.ok(Math.abs(p.at(-1)!-OBSERVED)<1e-10)
    const joined=run(resumeSteps(heard,proof),t=>p.push(t))
    const serial=run(prepareSteps(samples,sr,proof),t=>q.push(t))
    assert.deepEqual(p,q)
    assert.ok(p.every((t,i)=>t>=0&&t<=1&&(!i||t>=p[i-1]-1e-10)))
    assert.equal(p.at(-1),1)
    assert.deepEqual(joined,serial)
    assert.deepEqual(joined,plan)
    assert.equal(joined.tracking.neural,!!proof)
  }
})

test('The smallest equal-pass worker pool respects hardware and memory limits',()=>{
  assert.equal(poolSize(4,3,8),2)
  assert.equal(poolSize(5,3,8),3)
  assert.equal(poolSize(1,1,1),1)
  for(const cap of [1,2,3])for(const cores of [0,1,2,3,4,8])for(let n=1;n<80;n++){
    const max=Math.min(n,cap,Math.max(1,cores-1)),p=poolSize(n,cap,cores)
    assert.ok(p>=1&&p<=max)
    assert.equal(Math.ceil(n/p),Math.ceil(n/max))
    if(p>1)assert.ok(Math.ceil(n/(p-1))>Math.ceil(n/p))
  }
})
