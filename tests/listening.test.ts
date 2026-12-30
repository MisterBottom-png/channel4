import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {prepare} from '../src/prepare.ts'
import {mono12k} from '../src/music/input.ts'
import {transfers} from '../src/music/listening.ts'
import {rhythm} from '../src/analysis.ts'
import {Course} from '../src/course.ts'
import {boostGrade} from '../src/physics.ts'
import {tempoSummary} from '../src/music/timing.ts'

function impulses(bpm=120,group=4,pause=false){
  const x=new Float32Array(48000*48),beats:number[]=[],bars:number[]=[]
  for(let n=0;n<1000;n++){
    const t=.13+n*60/bpm
    if(t>=48)break
    if(pause&&t>=18&&t<30)continue
    beats.push(t)
    if(!(n%group))bars.push(t)
    const s=Math.round(t*48000)
    for(let i=0;i<2400&&s+i<x.length;i++){
      const u=i/48000
      x[s+i]=(n%group===0?.85:.35)*Math.sin(2*Math.PI*180*u)*Math.exp(-90*u)
    }
  }
  return {c:prepare(mono12k(x),12000),beats,bars}
}

test('A1. No lock, downbeat, beat marker, boost penalty or timed terrain in a real break',()=>{
  const {c,beats,bars}=impulses(120,4,true)
  const {pulse,rests}=c.listening
  assert.equal(pulse.asserted.length,beats.length)
  assert.equal(c.bars.length,18)
  assert.ok(c.bars.every((b,i)=>Math.abs(b.start-bars[i])<.03))
  assert.ok(pulse.asserted.every((t,i)=>Math.abs(t-beats[i])<.03))
  assert.ok(c.plan!.checked?.misses===0&&c.plan!.checked.maxError<.07)
  assert.equal(rests.length,1)
  const course=new Course(c)
  const inGap=(t:number)=>t>18.35&&t<29.65
  assert.ok(!course.markers(0,course.timeline(c.duration).x).some(m=>inGap(m.time)))
  assert.ok(!c.plan!.peaks.some(p=>inGap(p.start)&&['bar','beat','lift'].includes(p.source)))
  for(let i=1835;i<2965;i++){
    const t=i/100,r=rhythm(c,t)
    assert.equal(r.mode,'free');assert.equal(r.strong+r.beatPulse,0);assert.equal(boostGrade(r),'flow')
  }
  assert.equal(rhythm(c,30.13).mode,'beat')
  assert.equal(rhythm(c,17.63).mode,'beat')
  assert.equal(pulse.spans.filter(s=>s.mode==='free').length,1)
  assert.ok(pulse.spans.every(s=>Number.isFinite(s.level+s.existence+s.timing)&&s.options.every(o=>Number.isFinite(o.bpm+o.support))))
})

test('A2. Bar timing is distinct from pulse level and a denominator is an estimate',()=>{
  for(const [bpm,n] of [[120,4],[120,5],[120,7],[48,4],[36,4],[72,3],[174,4],[96,3],[160,7],[144,5],[210,7]]){
    const {c,bars}=impulses(bpm,n)
    assert.ok(c.plan!.checked!.maxError<=.07)
    assert.ok(c.bars.filter(b=>bars.some(t=>Math.abs(t-b.start)<.07)).length>=bars.length-1)
    if(bpm===174){
      assert.ok(Math.abs(c.bpm-87)<1)
      assert.ok(c.listening.pulse.spans.some(span=>span.options.some(a=>a.ratio===2&&a.sharedBars&&Math.abs(a.bpm-174)<2)))
    }
  }
})
test('A3. A silent input and a flat drone have no tempo authority',()=>{
  for(const x of [new Float32Array(12000*11),Float32Array.from({length:12000*11},(_,i)=>.3*Math.sin(2*Math.PI*174.34*i/12000))]){
    const c=prepare(x,12000)
    assert.equal(c.listening.pulse.asserted.length,0)
    assert.equal(tempoSummary(c).bpm,0)
    assert.equal(c.downbeats.length,0)
    assert.ok(c.beatWeight.every(w=>!w))
    assert.equal(boostGrade(rhythm(c,3.319)),'flow')
    assert.ok(!c.sections.some(s=>s.launch))
  }
})
test('Nested buffers transfer once even for overlapping views',()=>{
  const a=new Float32Array(50),extra=new Uint8Array(4)
  const data={points:a,deep:[{repeated:a.subarray(0,3)},extra]}
  const transfer=transfers(data)
  assert.deepEqual(transfer,[a.buffer,extra.buffer])
  const copy=structuredClone(data,{transfer})
  assert.equal(a.byteLength,0);assert.equal(copy.points.length,50)
})

import {features} from '../src/music/features.ts'
import {decodeEvidence,pulseFromTimes} from '../src/music/tracker.ts'
import {barClock} from '../src/music/hierarchy.ts'
import type {Choice} from '../src/music/entrances.ts'

test('An independent moving accent can resolve an interleaved subdivision. A displaced accent cannot',()=>{
  for(const n of [3,5,7]){
    const s=.24, bars=15, duration=bars*n*s
    const x=new Float32Array(Math.round(12000*duration))
    const e={beat:new Float32Array(Math.ceil(duration*50)).fill(-7),bar:new Float32Array(Math.ceil(duration*50)).fill(-7)}
    const times:number[]=[]
    for(let i=0;i<bars*n;i++){
      const t=.06+i*s,at=Math.round(t*12000)
      for(let j=0;j<1100&&j+at<x.length;j++)x[at+j]=(i%n?.43:.91)*Math.sin(j*.19)*Math.exp(-j/170)
      e.beat[Math.round(t*50)]=5
      if(i%n===0)e.bar[Math.round(t*50)]=5
      if(i%2===0)times.push(t)
    }
    const f=features(x,12000)
    const grid=(adjust:number)=>{
      const p=pulseFromTimes(times.map(t=>t+adjust),times.map(()=>.32),duration)
      return {pulse:p,path:'spectral',quality:.9,agreement:.66,guide:decodeEvidence(e),
        decisions:[],meterEvidence:e} satisfies Choice
    }
    const candidate=barClock(f,grid(0),e)!
    assert.ok(candidate)
    assert.equal(candidate.m.meter.numerator,n)
    assert.equal(candidate.m.bars.length,bars)
    assert.ok(candidate.p.tempo.every((x,j)=>Math.abs(x.time-.06-j*s)<.012))
    assert.ok(candidate.m.bars.every((b,j)=>b.beat===j*n&&b.start<b.end&&b.end<=f.duration))
    assert.equal(barClock(f,grid(.12),e),undefined)
  }
})

import {limitedLane} from '../src/music/entrances.ts'
test('Timing confidence expires at an unsupported edge and cannot bridge a missing span',()=>{
  const x=Float32Array.from({length:12000*35},(_,i)=>Math.sin(i*.22)*Math.exp(-((i/12000)%.5)*21))
  const f=features(x,12000)
  const at=[...Array.from({length:20},(_,i)=>4+i*.5),...Array.from({length:18},(_,i)=>20+i*.5)]
  const p=pulseFromTimes([...at],at.map(()=>.92),f.duration)
  const lane=limitedLane(f,p)
  for(const time of [1,15,17,19,30,33])assert.equal(lane[time*100],0)
  for(const time of [6,11,25,27])assert.ok(lane[time*100]>.96)
  for(let i=1;i<lane.length;i++)assert.ok(Math.abs(lane[i]-lane[i-1])<.05)
})
