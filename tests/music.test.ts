import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { analyze, average, HZ, rhythm, sample } from '../src/analysis.ts'
import { mean, percentile } from '../src/music/curves.ts'
import { mono12k } from '../src/music/input.ts'
import { Course } from '../src/course.ts'
import { prepare, preflight } from '../src/prepare.ts'
import { CRUISE, FAST, SLOW, terrain } from '../src/terrain.ts'
import { TAU, randomStream } from '../src/math.ts'
import { accentSignal, variableSignal } from './signals.ts'
import { steady } from './helpers.ts'

function errors(reference:number[],detected:Float32Array){
  return reference.map(t=>Math.min(...detected.map(s=>Math.abs(s-t))))
}
test('Time-varying pulse follows a continuous accelerando and abrupt tempo edits',()=>{
  for(const rate of [(t:number)=>80+t*2,(t:number)=>t<17?88:t<32?152:106]){
    const {samples,sr,beats}=variableSignal(rate)
    const c=analyze(samples,sr)
    const errs=errors(beats,c.beats)
    assert.ok(mean(errs)<.012,'mean '+mean(errs))
    assert.ok(Math.max(...errs)<.04,'largest '+Math.max(...errs))
    assert.equal(c.tempo.length,beats.length)
    for(const t of [5,13,22,28,37,44]){
      const interval=c.tempo.find(x=>x.time>=t)!
      assert.ok(Math.abs(interval.bpm-rate(interval.time))<3.6,'estimated '+interval.bpm+' near '+t)
    }
  }
})

test('Tempo and structure after three minutes still influence the end of the course',()=>{
  const {samples,sr}=variableSignal(t=>t<193?93:157,226)
  const c=prepare(samples,sr)
  assert.ok(c.tempo.some(p=>p.time>210&&Math.abs(p.bpm-157)<2))
  assert.ok(c.tempo.some(p=>p.time<170&&Math.abs(p.bpm-93)<2))
  assert.ok(c.plan!.checked!.landings>=Math.floor(c.duration/SLOW)-1)
  assert.ok(c.plan!.checked!.landings<=Math.ceil(c.duration/FAST))
  assert.ok(c.plan!.checked!.maxError<.01)
  assert.ok(c.plan!.reference!.contacts.at(-1)!.time>220)
  assert.ok(c.plan!.peaks.some(p=>p.start>210&&p.start<c.duration))
})

test('Estimates pickup phase, odd and compound meters despite unrelated syncopation',()=>{
  for(const meter of [3,5,6,7,9,10,11,12]) {
    const bpm=meter>5?178:115
    const secondary=meter===7?[2,4]:meter===6?[3]:[]
    const {samples,sr,bars}=accentSignal([{meter,bpm,bars:10,secondary}])
    const chart=prepare(samples,sr)
    const m=chart.meter!
    assert.equal(m?.numerator,meter,'cycle length '+meter)
    assert.equal(m.denominator,meter>5?8:4)
    assert.equal(m.groups.reduce((a,b)=>a+b),m.numerator)
    const err=errors(bars,chart.downbeats)
    assert.ok(err.filter(x=>x<.045).length>=bars.length*.9,'downbeat recall '+meter)
    assert.ok(Math.abs(chart.downbeats[0]-bars[0])<.045)
    assert.ok(chart.plan!.checked!.misses===0)
    const course=new Course(chart)
    const marks=course.markers(0,course.timeline(chart.duration).x)
    for(const m of marks.filter(x=>x.strong)){
      assert.ok(chart.bars.some(b=>Math.abs(b.beat-m.beat)<.01))
    }
    assert.ok(marks.some(x=>x.strong))
  }
})

test('Changes in meter move the downbeat grid inside one recording',()=>{
  const {samples,sr,bars}=accentSignal([
    {meter:3,bpm:119,bars:16},{meter:5,bpm:119,bars:14},{meter:7,bpm:119,bars:11},
  ])
  const chart=prepare(samples,sr)
  const sequence=chart.bars.map(b=>b.meter.numerator).filter((n,i,a)=>n!==a[i-1])
  assert.deepEqual(sequence,[3,5,7])
  assert.ok(errors(bars,chart.downbeats).every(x=>x<.045))
  assert.equal(chart.downbeats.length,bars.length)
  assert.ok(chart.bars.every((b,i)=>!i||chart.bars[i-1].end<=b.start+.0001))
  assert.equal(chart.plan!.checked!.misses,0)
})

test('A silent track does not manufacture confidence, bars, pitch or launches',()=>{
  const c=prepare(new Float32Array(12000*22),12000)
  assert.equal(c.pulseConfidence,0)
  assert.equal(c.meter,null)
  assert.equal(c.downbeats.length,0)
  assert.equal(c.sections.length,1)
  assert.equal(c.cues.length,0)
  for(const a of [c.voicing,c.register,c.contour,c.tension,c.release,c.anticipation])assert.ok(a.every(x=>x===0))
  assert.ok(c.plan!.checked!.landings>=Math.floor(c.duration/SLOW))
  assert.ok(c.plan!.reference!.holds.length<=Math.ceil(c.duration/FAST))
})

test('Voiced sweep, rest and reverse sweep have distinct pitch directions',()=>{
  const sr=12000
  const samples=new Float32Array(10*sr)
  let phase=0
  for(let i=0;i<samples.length;i++){
    const t=i/sr
    if(t>=4&&t<6)continue
    phase+=TAU*210*2**((t<4?t:10-t)*.35)/sr
    samples[i]=.47*Math.sin(phase)+.1*Math.sin(phase*2)
  }
  const c=analyze(samples,sr)
  assert.ok(average(c.voicing,1,3)>.86)
  assert.ok(average(c.voicing,4.4,5.6)<.01)
  assert.ok(average(c.contour,.7,3.2)>.27)
  assert.ok(average(c.contour,6.8,9.3)<-.27)
  const estimate=sample(c.register,2)
  assert.ok(Math.abs(estimate-(69+12*Math.log2(210*2**.7/440)))<.5)
  assert.equal(c.chroma.length,10*25*12)
  assert.equal(c.contour.length,10*HZ)
})

test('Section recurrence, phrasing, tension and lift anticipation come from the full signal',()=>{
  const sr=12000,rnd=randomStream(4627)
  const samples=new Float32Array(sr*42)
  for(let i=0;i<samples.length;i++){
    const t=i/sr
    if(t<14||t>=28)samples[i]=.11*Math.sin(TAU*410*t)
    else samples[i]=(.35+.56*Math.min(1,(t-14)/8))*(.48*Math.sin(TAU*105*t)+.18*(rnd()-.5))
  }
  const c=prepare(samples,sr)
  const a=c.sections.find(s=>Math.abs(s.start-14)<.7)
  const b=c.sections.find(s=>Math.abs(s.start-28)<.7)
  assert.ok(a&&b,JSON.stringify(c.sections))
  assert.equal(c.sections[0].label,b.label)
  assert.notEqual(a.label,b.label)
  assert.equal(a.launch,true)
  assert.ok(c.plan!.peaks.some(p=>Math.abs(p.start-a.start)<.001))
  assert.ok(sample(c.anticipation,a.start-.24)>.24)
  assert.ok(sample(c.release,b.start+.08)>.19)
  assert.ok(average(c.tension,21,26)>average(c.tension,3,7)+.09)
  assert.equal(c.phrases[0].start,0)
  assert.equal(c.phrases.at(-1)!.end,c.duration)
  assert.ok(c.phrases.every((p,i)=>p.end>p.start&&(!i||c.phrases[i-1].end===p.start)))
  const without=terrain({...c,anticipation:new Float32Array(c.anticipation.length)})
  const j=c.plan!.peaks.findIndex(w=>w.start===a.start)-1
  assert.ok(c.plan!.peaks[j].height>without.peaks[j].height||c.plan!.peaks[j].dx>without.peaks[j].dx)
})

test('Stereo downmix resists phase cancellation and rejects strong ultrasonic aliases',()=>{
  const tone=(hz:number)=>Float32Array.from({length:48000},(_,i)=>.6*Math.sin(TAU*hz*i/48000))
  const left=tone(275),right=left.map(v=>-v)
  const down=mono12k(left,right)
  const rms=(s:Float32Array)=>Math.sqrt(mean(s.map(x=>x*x)))
  assert.ok(rms(down)>.39)
  assert.ok(rms(mono12k(tone(9800)))<.008)
})

test('Dense tempo changes and large dynamics retain safe durations, slopes and a verified line',()=>{
  const rnd=randomStream(157)
  for(let k=0;k<25;k++){
    const chart=steady(58+Math.floor(rnd()*159),40+rnd()*17,2+Math.floor(rnd()*10))
    chart.seed=k*1591
    for(const curve of [chart.energy,chart.bass,chart.sparkle,chart.anticipation,chart.tension]){
      for(let j=0;j<curve.length;j+=47)curve.fill(rnd()>.5?0:1,j,j+47)
    }
    for(let t=4+rnd();t<chart.duration-3;t+=10+rnd()*2)chart.sections.push({...chart.sections[0],start:t,launch:true})
    const c=preflight(chart)
    const course=new Course(c)
    assert.ok(c.plan!.checked!.maxHeight<42)
    assert.equal(c.plan!.checked!.misses,0)
    for(const peak of c.plan!.peaks){
      const dt=peak.end-peak.start
      assert.ok(dt>FAST-.001&&dt<SLOW+.001)
    }
    for(const a of course.arcs)assert.ok(Math.abs(a.dy/a.dx)*Math.PI*.5<1.10)
    assert.ok(course.timeline(0).span<1.35*CRUISE)
    assert.ok(Number.isFinite(rhythm(c,c.duration).phase))
  }
})
