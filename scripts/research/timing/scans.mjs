/** Additional checks with neural tracking disabled, and on independent
 * clip-level meter judgements. These labels contain no beat timestamps. */
import { strict as assert } from 'node:assert'
import { readFileSync as file } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { pulseGroup } from '../meter/pulses.mjs'

const read=p=>JSON.parse(file(p,'utf8'))
const main=read('reports/game.json')
const meter=read('reports/meter/recorded.json')
const catalog='scripts/research/meter/catalog.json'
assert.equal(digest(file(catalog)),meter.catalog)
const clips=read(catalog)
const dirs=process.argv.slice(2)
assert.equal(dirs.length,2,'Provide the old and new measurement directories.')
const sets=dirs.map(dir=>{
  const project=read(join(dir,'project.json')).data
  const verify=(r,n,quick)=>{
    assert.deepEqual(r.pipeline,project.pipeline)
    assert.equal(r.browser,project.browser)
    assert.ok(!r.baseline&&!r.ablation&&r.quick===quick)
    const tracks=Object.values(r.tracks)
    assert.equal(tracks.length,n)
    for(const t of tracks){
      assert.equal(t.tracking.neural,!quick)
      assert.ok(t.checked.misses===0&&t.checked.maxError<.07)
      assert.ok(Object.keys(t.policies).length===10&&Object.values(t.policies).every(p=>p.completed))
    }
    return {songs:n,controllers:n*10,attempts:tracks.map(t=>t.attempts),fallback:tracks.filter(t=>t.fallback).length,
      maxErrorMs:1000*Math.max(...tracks.map(t=>t.checked.maxError))}
  }
  const quick=read(join(dir,'quick.json'))
  const basic=verify(quick.data,21,true)
  assert.deepEqual(quick.labelled.map(x=>x.ref),main.labelled.map(x=>x.ref))
  for(const [k,v] of Object.entries(quick.data.tracks))assert.equal(v.audioSha256,project.tracks[k].audioSha256)
  const scores=Object.fromEntries(Object.entries(quick.groups).map(([k,v])=>[k,{
    beats:v.beats.f1,downbeats:v.downbeats.f1
  }]))
  const full=read(join(dir,'meter.json')).data
  const controls=verify(full,6,false)
  const clipsCompared=meter.recordings.map(({key,meter:expected})=>{
    const v=full.tracks[key]
    assert.equal(v.audioSha256,clips[key].sha256)
    return {key,expected,numerator:v.meter?Number(v.meter.split('/')[0]):null,group:pulseGroup(v)}
  })
  return {quick:{...basic,scores},controls:{...controls,clips:clipsCompared,
    correctNumerators:clipsCompared.filter(x=>x.numerator===x.expected).length,
    matchingPulses:clipsCompared.filter(x=>x.group===x.expected).length}}
})
for(const group of Object.keys(sets[0].quick.scores))assert.ok(
  sets[1].quick.scores[group].beats>=sets[0].quick.scores[group].beats)
console.log(JSON.stringify({before:sets[0],after:sets[1]},null,2))
