import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import { pair, summary } from '../scripts/score.mjs'
import { alignment } from '../src/audit.ts'
import { preflight } from '../src/prepare.ts'
import { steady } from './helpers.ts'

test('Event matching rejects duplicates and octave substitutions and minimizes total timing error',()=>{
  const twice=summary(pair([.5,1,1.5],[.5,.75,1,1.25,1.5],.07))
  assert.equal(twice.recall,1)
  assert.equal(twice.precision,.6)
  assert.equal(twice.f1,.75)
  const ambiguous=pair([.1,.18],[.03,.12],.07)
  assert.equal(ambiguous.matches.length,2)
  assert.equal(pair([1],[.96,1.01,1.03],.07).matches[0].detected,1.01)
  assert.equal(pair([1],[1.0701],.07).matches.length,0)
})
test('Terrain audit distinguishes detected cues, final crest shifts and removed lifts',()=>{
  const c=preflight(steady(120,20))
  const t=c.plan!.peaks.find(w=>w.start>3)!.start
  c.cues=[{kind:'arrival',time:t,prepare:t-2,strength:.8},
    {kind:'release',time:t+.2,prepare:t-1.6,strength:.6},
    {kind:'arrival',time:t+.7,prepare:t-1.3,strength:.4}]
  c.plan!.audit!.suppressed=[t]
  const links=alignment(c)
  assert.deepEqual(links.filter(l=>l.type==='arrival'||l.type==='release').map(l=>l.status),['aligned','shifted','unpaired'])
  assert.ok(links.some(l=>l.type==='lift'&&l.removed&&l.status==='unpaired'))
})

import { evaluateAnnotations } from '../scripts/annotations.mjs'
import { offsets } from '../scripts/statistics.mjs'
const measured={
  duration:12,audioSha256:'test-identifier',
  beats:[.5,1.02,2.1,2.52,3.015,4,10,10.5,11],downbeats:[0,2.05,3.6,5.08],
  sections:[0,4.7,7.3],phrases:[0,4.6,7.2],meter:'3/4',bars:[[0,2,'4/4'],[2,3.6,'3/4'],[3.6,5,'3/4'],[5,7,'4/4'],[7,12,'4/4']],
  cues:[{time:4.29},{time:7.42}],crests:[0,4.01,7.24],passes:[0,3.82,7.02],triggers:[7.02],
  controls:{presses:[0,2,3,7,10]},play:{apex:'3/3'},smoothing:0,fallback:false
}
test('An external annotation can use a cropped interval, mixed meters and separately scored targets',()=>{
  const results=evaluateAnnotations(measured,{
    start:1,end:10,beats:[.5,1,2,3,4,10,11],downbeats:[2,3.6,5],sections:[4,7],phrases:[4,7],
    meter:[{start:0,end:2,meter:'4/4'},{start:2,end:6,meter:'3/4'},{start:6,end:11,meter:'4/4'}],
    events:[4,7],launches:[7],audioSha256:'test-identifier'
  })
  assert.equal(results.beats.reference,4)
  assert.equal(results.beats.detected,5)
  assert.equal(results.beats.tp,3)
  assert.equal(results.downbeats.tp,2)
  assert.equal(results.meter.coverage,8/9)
  assert.equal(results.sections.tp,1)
  assert.equal(results.broadSections.tp,2)
  assert.equal(results.detectedEvents.tp,0)
  assert.equal(results.crests.tp,1)
  assert.equal(results.rider.tp,1)
  assert.equal(results.launches.tp,1)
  assert.equal(results.play.inputs,3)
})
test('External labels fail closed on wrong takes, negative time, duplicates, empty reports and overlapping meters',()=>{
  for(const labels of [
    {audioSha256:'another-transfer',beats:[0]},
    {beats:[.25,.25]}, {downbeats:[4,3]}, {beats:[-1]}, {events:[13]}, {},
    {meter:[{start:1,end:5,meter:'3/4'},{start:4,end:7,meter:'5/4'}]},
    {meter:'4/0'},{start:1,end:1,events:[]}
  ])assert.throws(()=>evaluateAnnotations(measured,labels))
})
test('Actual crossing metrics preserve signed error and measure both tails',()=>{
  const result=offsets([-.09,-.02,.002,.07])
  assert.equal(result.early,2)
  assert.equal(result.measured,4)
  assert.equal(result.onTime,3)
  assert.equal(result.max,90)
  assert.equal(result.median,-9)
  assert.equal(result.medianAbsolute,45)
  assert.equal(result.mae,45.5)
  assert.equal(offsets([]).mae,null)
})
