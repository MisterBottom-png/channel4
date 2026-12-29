import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync as file } from 'node:fs'
import { createHash } from 'node:crypto'
import { instantiate,merge,sliceAudio,windows,frameCount } from '../src/music/beat-model.ts'
import { barPosterior,choosePulse,decodeEvidence } from '../src/music/tracker.ts'
import { features } from '../src/music/features.ts'
import { pulses } from '../src/music/pulse.ts'
import { recurrence } from '../src/music/recurrence.ts'
import { accentSignal,variableSignal } from './signals.ts'
import { prepare } from '../src/prepare.ts'

function synthetic(n:number,group=5,step=22,phase=5){
  const beat=new Float32Array(n*step+phase).fill(-11)
  const bar=beat.slice()
  for(let j=0;j<n;j++){
    beat[phase+j*step]=6
    if(j%group===0)bar[phase+j*step]=6
  }
  return {beat,bar}
}
test('Peak decoding retains odd groupings, pickup phase and isolated changes of pattern',()=>{
  for(const n of [2,3,5,7,9,11,12]){
    const e=synthetic(n*7,n)
    const out=decodeEvidence(e)
    assert.equal(out.times.length,n*7)
    assert.equal(out.cycle?.pulses,n)
    assert.equal(out.downbeats.length,7)
    const phase=barPosterior([0,0,...out.levels])[0]
    assert.equal(phase.pulses,n)
    assert.equal(phase.phase,2%n)
  }
  const flex=synthetic(65,7)
  flex.bar.fill(-7)
  const indices=[2,9,16,23,30,35,40,45,50,53,56,59,62]
  for(const i of indices)flex.bar[5+i*22]=6
  const out=decodeEvidence(flex)
  assert.deepEqual([...out.downbeats],indices.map(i=>out.times[i]))
  assert.equal(out.cycle,null)
})

test('Uncertain bar repairs require support and never add beats or extrapolate ends',()=>{
  const e=synthetic(90,5)
  e.bar[5+22*20]=-.2
  e.bar[5+22*40]=-9
  e.bar[5]=-.5
  e.beat[5+22*44+6]=1
  const out=decodeEvidence(e)
  assert.equal(out.repairs,1)
  assert.ok(out.downbeats.includes(out.times[20]))
  assert.ok(!out.downbeats.includes(out.times[0]))
  assert.ok(!out.downbeats.includes(out.times[40]))
  assert.equal(out.times.length,90)
  e.bar.fill(-12)
  e.beat.fill(-1)
  const empty=decodeEvidence(e)
  assert.equal(empty.times.length,0)
  assert.equal(empty.cycle,null)
  assert.equal(empty.downbeats.length,0)
})

test('Synchronous attacks can veto a confident neural clock on the offbeats',()=>{
  const {samples,sr}=accentSignal([{meter:5,bpm:120,bars:11}],0,false)
  const f=features(samples,sr),p=pulses(f)
  const e=synthetic(55,5,25,15)
  const choice=choosePulse(f,p,e)
  assert.ok(choice.quality>.85)
  assert.equal(choice.path,'spectral')
  assert.equal(choice.pulse,p)
  const agree=choosePulse(f,p,synthetic(55,5,25,3))
  assert.equal(agree.path,'fusion')
  assert.ok(agree.pulse.tempo.every((t,i,v)=>!i||t.time>v[i-1].time))
})

test('A genuine three-to-two tempo change retains the new level',()=>{
  const {samples,sr,beats}=variableSignal(t=>t<21?108:162,50)
  const c=prepare(samples,sr)
  for(const [a,b,tempo] of [[4,17,108],[26,45,162]]){
    const checked=c.tempo.filter(x=>x.time>a&&x.time<b)
    assert.ok(checked.length>15)
    assert.ok(checked.every(p=>Math.abs(p.bpm-tempo)<5))
    const hits=beats.filter(t=>t>a&&t<b)
    assert.ok(hits.every(t=>checked.some(x=>Math.abs(x.time-t)<.04)||Math.abs(t-b)<.04||Math.abs(t-a)<.04))
  }
  assert.ok(c.plan?.checked?.landings)
})

test('Recurrence recognizes return of a texture across a contrasting middle and is silent on zeros',()=>{
  const input=new Float32Array(12*25*54)
  assert.ok(recurrence(input,25).strength.every(x=>x===0))
  for(let i=0;i<54*25;i++){
    const t=i/25
    input[i*12+(t<18||t>=36?Math.floor(t%3):8+Math.floor(t%2))]=1
  }
  const r=recurrence(input,25)
  assert.ok(r.at(18)>.6&&r.at(36)>.6)
  assert.ok(r.at(18)>r.at(27))
})

test('Neural stitching covers tails and obeys first-window precedence independent of completion order',()=>{
  for(const size of [142,1487,1488,1489,1500,2976,2977,9120]){
    const offsets=windows(size)
    const parts=offsets.map((o,i)=>{
      const beat=Float32Array.from({length:Math.min(size,1488)},(_,j)=>o+j+i*100000)
      return {beat,bar:beat.map(x=>-x)}
    })
    const m=merge(size,parts)
    for(let i=0;i<size;i++){
      const expected=i+offsets.findIndex(o=>o<=i&&i<o+1488)*100000
      assert.equal(m.beat[i],expected)
      assert.equal(m.bar[i],-expected)
    }
  }
})

test('The two shipped model parts restore the verified checkpoint and the WASM kernel resets cleanly',()=>{
  const read=(name:string)=>new Uint8Array(file('engine/'+name)).buffer
  const weights=new Uint8Array(Buffer.concat(['a','b'].map(n=>file('engine/small0-'+n+'.bin'))))
  assert.equal(createHash('sha256').update(weights).digest('hex'),'2918c8f452bbfbfbb607f327cfb1371c3b06e679eb105bc2f1e9e13aa2f6534f')
  const manifest=JSON.parse(file('engine/library.json','utf8'))
  for(const [key,value] of Object.entries(manifest.engine))
    assert.equal(createHash('sha256').update(file(key)).digest('hex'),value,key)
  assert.equal(createHash('sha256').update(file('engine/library.bin')).digest('hex'),manifest.hash)
  const predict=instantiate({weights:weights.buffer,wasm:read('beat.wasm'),filter:read('filter.bin')})
  const signal=new Float32Array(48000*3+100)
  const initial=predict(sliceAudio(signal,0))
  assert.equal(initial.beat.length,frameCount(signal.length).length)
  assert.ok(initial.bar.every(Number.isFinite)&&initial.beat.every(Number.isFinite))
  for(let i=0;i<signal.length;i+=7700)signal[i]=.77
  const noisy=predict(sliceAudio(signal,0))
  assert.notDeepEqual(initial,noisy)
  signal.fill(0)
  assert.deepEqual(initial,predict(sliceAudio(signal,0)))
})
