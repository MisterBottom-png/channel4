import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { impulseSequence } from './helpers.ts'
import { rhythm } from '../src/analysis.ts'
import { Resonance } from '../src/visual/resonance.ts'
import { worldFor } from '../src/visual/world.ts'
import { releaseAccent } from '../src/arrange.ts'

test('A measured return restores a coastline across a changed section letter',()=>{
  const song=impulseSequence(136,33)
  const story=song.listening.story
  assert.ok(story)
  const repeat=[0,11,22]
  song.sections=repeat.map((start,i)=>({...song.sections[0],start,end:start+11,label:String.fromCharCode(65+i)}))
  story.sections=repeat.map((start,i)=>({...story.sections[0],start,end:start+11,family:i,
    role:'chorus',prior:i===2?.18:undefined}))
  const initial=worldFor(song)
  assert.deepEqual(initial.passages.map(p=>p.motif),[0,1,0])
  assert.deepEqual(initial.passages.map(p=>p.visit),[0,0,1])
  // A role by itself, even a confident one, cannot imply the same material.
  story.sections[2].prior=undefined
  const alternate=worldFor({...song})
  assert.deepEqual(alternate.passages.map(p=>p.motif),[0,1,2])
  assert.equal(alternate.seed,initial.seed)
  assert.equal(alternate.coast,initial.coast)
})

test('Independent environment responses are continuous, silent during a rest and opt out of added motion',()=>{
  const song=impulseSequence(120,12,true)
  const story=song.listening.story
  assert.ok(story?.performance)
  const p=story.performance
  const result=new Resonance()
  const at=(t:number,reduced=false)=>Array.from(result.read(song,t,rhythm(song,t),reduced).arrangement)
  song.energy.fill(1)
  const off=[0,0,0,0]
  for(const a of [p.low,p.flight,p.accents,p.change,p.solo])a.fill(0)
  story.chapters={candidates:[],starts:[],blocks:[]}
  assert.deepEqual(at(6),off)
  for(const [i,curve] of [p.low,p.flight,p.accents,p.change].entries()){
    curve.fill(.83)
    const v=at(6)
    assert.ok(v[i]>.35)
    assert.deepEqual(v.filter((_,k)=>k!==i),[0,0,0])
    assert.deepEqual(at(6,true),off)
    assert.deepEqual(at(6),v)
    curve.fill(0)
  }
  story.chapters.starts=[0,6,12]
  const seen=at(6)
  assert.ok(seen[3]>.3)
  assert.ok(Math.abs(at(6.001)[3]-at(5.999)[3])<.01)
  assert.equal(at(11)[3],0)
  song.energy.fill(0)
  song.expression.fill(0)
  assert.deepEqual(at(6),off)
})

test('Release support at a real attack never comes from a cymbal, role name or arbitrary clock tick',()=>{
  const song=impulseSequence(106,14)
  const story=song.listening.story
  assert.ok(story?.events.length)
  const event={...story.events[0],attack:1,reliability:.9,salience:.96,peak:7}
  story.events=[{...event,source:'transients',basis:'tick',type:'attack'}]
  assert.equal(releaseAccent(song,7),0)
  story.events[0].basis='impact'
  assert.ok(releaseAccent(song,7)>.8)
  assert.equal(releaseAccent(song,7.2),0)
  story.events[0].source='parts'
  assert.equal(releaseAccent(song,7),0)
})
