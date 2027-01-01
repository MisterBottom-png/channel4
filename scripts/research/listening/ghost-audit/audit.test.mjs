import {test} from 'node:test'
import assert from 'node:assert/strict'
import {subset} from './songs.mjs'
import {quiet,index,delta} from './measure.mjs'

test('one detection cannot count as both a regular and a ghost snare',()=>{
 assert.deepEqual(subset([.4,.44],[.402],[.44],[],.05),[1,2,0,0,1,0,0])
 assert.deepEqual(subset([.4,.44],[.402,.447],[.44],[],.05),[2,2,0,1,1,0,0])
 assert.throws(()=>subset([.4],[.4],[.41],[],.05))
})
test('ignored velocities have lower priority than scored hits',()=>{
 assert.deepEqual(subset([.4],[.433],[],[.436],.05),[1,1,0,0,0,0,1])
 assert.deepEqual(subset([.4],[.433],[],[.436],.025),[0,1,0,0,0,1,1])
})
test('removal credit requires an event absent in the control',()=>{
 const t={intervention:'absent',digest:'a',seed:42,condition:'joint',truth:[[0,.1],[2,.1]],actors:[]}
 const tags=[t,{...t,intervention:'soft',truth:[...t.truth,[1,.1]],actors:[{time:.1,kind:1,weak:true,role:'direct'}]}]
 const a=index(tags,[[[1,.11]],[[1,.12]]],.05)
 const b=index(tags,[[[2,.11]],[[1,.12]]],.05)
 const [q]=quiet('wire-dev',tags,{a,b},.05)
 assert.equal(q.a.hit,1);assert.equal(q.a.clean,0)
 assert.equal(q.b.hit,1);assert.equal(q.b.clean,1)
 tags[0].digest='wrong'
 assert.throws(()=>quiet('wire-dev',tags,{a,b},.05))
})
test('muted stress pass preserves regular reference assignments',()=>{
 const tag={seed:8,base:'a',actors:[],truth:[]}
 const actors=[{kind:1,time:.07},{kind:1,time:.11,weak:true}]
 const tags=[tag,{...tag,actors,truth:actors.map(a=>[1,a.time])}]
 const withHit=index(tags,[[],[[1,.07],[1,.11]]],.05)
 const muted=index([tag,{truth:[[1,.07]]}],[[],[[1,.07]]],.05)
 const [r]=quiet('stress-dev',tags,{snare:withHit},.05,{snare:muted})
 assert.equal(r.ordinal,2)
 assert.equal(r.snare.clean,1)
 assert.equal(r.snare.strictClean,0)
})
test('paired bootstrap samples whole scenes, including all of their trials',()=>{
 const r=(group,h)=>({group,a:{hit:h},b:{hit:1-h}})
 const all=[r(1,1),r(1,0),r(2,0),r(2,1)]
 assert.deepEqual(delta(all,'a','b','hit'),[2,4,0,2,2,0,0,0,0])
})
