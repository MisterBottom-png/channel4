import test from 'node:test'
import {strict as assert} from 'node:assert'
import {sequence,assignments,density,gain,match,observeTrial,type Attempt} from '../scripts/research/listening/study-metrics.ts'
import type {Chart} from '../src/analysis.ts'
import type {RideReview} from '../src/ride-log.ts'

test('private comparison has two possible orders, balanced first and last',()=>{
  const keys=Array.from({length:256},(_,i)=>assignments(i/256))
  assert.equal(keys.filter(x=>x.A==='control').length,128)
  for(const key of keys){
    const labels=sequence.map(letter=>key[letter])
    assert.equal(labels[0],labels[3])
    assert.equal(labels[1],labels[2])
    assert.notEqual(labels[0],labels[1])
  }
})
test('identical evaluation window, flag unequal action counts or marked peaks',()=>{
  const c={plan:{reference:{holds:[{start:0},{start:12},{start:15}]}},
    sections:[{start:0,launch:false},{start:9,launch:true},{start:15,launch:true}]} as Chart
  const x=density(c,15)
  assert.deepEqual(x,{presses:2,launches:1,minutes:.25,perMinute:8})
  assert.equal(match(x,x),true)
  assert.equal(match(x,{...x,presses:4}),false)
  assert.equal(match(x,{...x,launches:3}),false)
})
test('study keeps signed releases and skipped launches, excludes names, future events and unknown offsets',()=>{
  const review={title:'Secret',path:'/home/test',id:'SECRET',
    releases:[{input:0,offset:-.0321,beatOffset:null,points:4},{input:2,offset:null,beatOffset:null,points:0},
      {input:4,offset:.082,beatOffset:-.031,points:21},{input:10,offset:.013,beatOffset:.01}],
    holds:[{start:0},{start:2},{start:10}],flights:[{peak:5,takeoffAt:null},{peak:11,takeoffAt:null}],
    boosts:[{time:9,grade:'offbeat'},{time:10,grade:'perfect'}],totals:{score:1,misses:1,bestChain:2,breakdown:{}}} as unknown as RideReview
  const first:Attempt={...observeTrial(review,10),letter:'A',pauses:0,muted:false,restarts:0,unfair:null}
  assert.doesNotMatch(JSON.stringify(first),/secret|home/i)
  assert.deepEqual(first.geometryMs,[-32,82])
  assert.deepEqual(first.clockMs,[-31])
  assert.deepEqual([first.presses,first.releases,first.unrated,first.skipped,first.boosts,first.offbeat,first.paid],[2,3,1,1,1,1,2])
  const next={...first,geometryMs:[-20],unfair:0,score:5}
  const out=gain([first,{...first,letter:'B'},next],'A')
  assert.deepEqual([out.before,out.after,out.change,out.improvement],[57,20,-37,4])
  assert.deepEqual(out.unfair,[null,0])
  assert.equal(gain([first,{...next,geometryMs:[]}],'A').change,null)
  assert.throws(()=>gain([first],'A'))
})
