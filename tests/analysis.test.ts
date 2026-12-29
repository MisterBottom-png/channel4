import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { analyze, rhythm, average, HZ } from '../src/analysis.ts'
import { impulseSequence } from './helpers.ts'

test('Silence, short decodes, sustained noise and one-shots yield bounded, playable curves',()=>{
  const sizes=[12000,24000,26933,48000,120000]
  for(const size of sizes){
    const data=new Float32Array(size)
    if(size===48000) data.fill(.21)
    if(size===26933) data[1730]=.83
    if(size===120000) for(let j=0;j<size;j++)data[j]=Math.sin(j*.13)*.11
    const c=analyze(data,12000)
    assert.ok(c.bpm>=70&&c.bpm<=185)
    assert.ok(c.sections.length>=1)
    assert.equal(c.sections[0].start,0)
    assert.ok(c.beats.at(-1)!>c.duration)
    assert.ok(c.beats.every((t,i,arr)=>Number.isFinite(t)&&(!i||t>arr[i-1])))
    for(const curve of [c.energy,c.bass,c.sparkle,c.onset]){
      assert.equal(curve.length,Math.ceil(size/12000*HZ))
      assert.ok(curve.every(n=>n>=0&&n<=1))
    }
    for(const t of [0,.15,c.duration*.531,c.duration]){
      const r=rhythm(c,t)
      assert.ok(r.phase>=0&&r.phase<=1)
      assert.ok(Number.isFinite(r.period+r.pulse+r.hit))
    }
  }
})

test('Isolated metronome onsets, including syncopated subdivisions, are phase aligned',()=>{
  for(const tempo of [80,88,96,110,124,128,138,150,168,176]) {
    const song=impulseSequence(tempo,27,true)
    assert.ok(Math.abs(song.bpm-tempo)<.65,'expected '+tempo+', estimated '+song.bpm)
    let sum=0, n=0
    for(let i=0;i<song.beats.length;i++){
      const t=song.beats[i]
      if(t>=song.duration-1)break
      const phase=(t-.071)*tempo/60
      sum+=Math.abs(phase-Math.round(phase))*60/tempo
      n++
    }
    assert.ok(sum/n<.034,'mean absolute onset error '+sum/n)
    assert.ok(average(song.energy,12,23)>average(song.energy,1,7)*1.6)
    assert.ok(song.sections.some(sec=>sec.start>0))
  }
})
test('Re-analyzing the same waveform yields the same chart, peaks and seed',()=>{
  const a=impulseSequence(118,11),b=impulseSequence(118,11)
  assert.deepEqual(a,b)
  assert.notEqual(a.seed,impulseSequence(127,11).seed)
})

test('The frequency display distinguishes a bass pulse, a high tone and silence',async()=>{
  const {BANDS,readSpectrum}=await import('../src/spectrum.ts')
  const rate=12000
  const samples=Float32Array.from({length:rate*3},(_,i)=>
    i<rate?Math.sin(2*Math.PI*100*i/rate):i<rate*2?.3*Math.sin(2*Math.PI*2300*i/rate):0)
  const s=analyze(samples,rate).spectrum
  const bins=new Float32Array(BANDS.length)
  readSpectrum(s,.8,bins)
  assert.ok(bins[BANDS.indexOf(100)]>.94)
  assert.ok(bins[BANDS.indexOf(2300)]<.04)
  readSpectrum(s,1.8,bins)
  assert.ok(bins[BANDS.indexOf(100)]<.1)
  assert.ok(bins[BANDS.indexOf(2300)]>.94)
  readSpectrum(s,2.95,bins)
  assert.ok(Math.max(...bins)<.01)
})
