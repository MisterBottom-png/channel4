import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { steady } from './helpers.ts'
import { boundaries,proposals } from '../src/music/form-model.ts'
import { harmonicChanges } from '../src/music/infill.ts'
import detector from '../src/music/boundary.json' with {type:'json'}
import { BANDS,SPECTRA_PER_SECOND as hz } from '../src/spectrum.ts'
import { context } from '../src/music/context.ts'
import { structure } from '../src/music/structure.ts'

function example(shift=0){
  const c=steady(120,96)
  // Abstract bin labels. A change in the repeated distribution every 16 s.
  c.chroma=Float32Array.from({length:96*hz*12},(_,i)=>{
    const t=i/(12*hz)
    return Number(i%12===(Math.floor(t/2)%4+6*(Math.floor(t/16)%2)+shift)%12)
  })
  return {...c,loudness:c.energy,spectrum:new Float32Array(96*hz*BANDS.length).fill(.25)}
}

test('Game uses the evaluated checkpoint and treats all twelve pitch classes uniformly',()=>{
  const weights=readFileSync(new URL('../src/music/boundary.json',import.meta.url))
  const sha=createHash('sha256').update(weights).digest('hex')
  assert.equal(sha,'199a5da421bcc3f7c186ed4016304ba76705ac77ccd07268c82f8bfb00794a96')
  const a=boundaries(detector,example().chroma,hz)
  const b=boundaries(detector,example(5).chroma,hz)
  assert.deepEqual(a.borders,[16,32,48,64,80])
  assert.deepEqual(b.borders,a.borders)
  assert.ok(a.p.every((p,i)=>Number.isFinite(p)&&p>=0&&p<=1&&Math.abs(p-b.p[i])<1e-5))
})

test('Only isolated changes supported by a confident bar can become a phrase cue',()=>{
  const p=new Float32Array(126)
  p[36]=.95;p[62]=.94;p[68]=.99;p[69]=.91;p[109]=.69
  assert.deepEqual(proposals(p,.7),[9,17])
  const c=example()
  const at=(chart:typeof c)=>harmonicChanges(chart,chart,chart.sections).map(x=>x.time)
  assert.deepEqual(at(c),[16,32,48,64,80])
  assert.deepEqual(at({...c,downbeats:new Float32Array(0)}),[])
  const quiet=c.bars.map(b=>({...b,meter:{...b.meter,confidence:.12}}))
  assert.deepEqual(at({...c,bars:quiet}),[])
  const sections=[{...c.sections[0],end:18},{...c.sections[0],start:18}]
  assert.deepEqual(at({...c,sections}),[32,48,64,80])
  const early=c.downbeats.map(t=>t+.82)
  assert.deepEqual(at({...c,downbeats:early}),[])
})

test('Harmonic suggestions do not create or delete sections, launches or classified events',()=>{
  const c=example()
  const analysis=context(c)
  const base=structure(c,analysis,c,c)
  const full=structure(c,analysis,c,c,true)
  assert.deepEqual(full.sections,base.sections)
  assert.deepEqual(full.cues,base.cues)
  assert.ok(!base.phrases.some(p=>p.harmonicConfidence))
  assert.ok(full.phrases.some(p=>p.harmonicConfidence))
  for(const p of full.phrases.filter(p=>p.harmonicConfidence)){
    assert.ok(p.harmonicConfidence!>=detector.threshold)
    assert.ok(c.downbeats.includes(p.start))
    assert.ok(full.sections.every(s=>Math.abs(p.start-s.start)>=8&&Math.abs(p.start-s.end)>=8))
  }
})
