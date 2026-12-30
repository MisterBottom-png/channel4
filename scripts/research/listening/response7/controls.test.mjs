import test from 'node:test'
import {strict as assert} from 'node:assert'
import {coincidences,groupScore,matches,movement} from './matches.mjs'
import {design,sourceBank} from './scenes.mjs'
import {analyse,revise,t6} from './signal.mjs'
import {compress,recover} from './cache.mjs'
import {pack} from '../percussion/forecast.mjs'
import {random} from '../controls.mjs'

test('one timestamp with all three classes is one triple and zero pairs',()=>{
 const x=coincidences([[0,.005],[1,.005],[2,.005],[0,1.3],[2,1.3],[1,1.4],[2,1.405],[0,1.415]])
 assert.deepEqual([x.single,x.pairs,x.triples],[3,1,1])
 assert.deepEqual(x.adjacent,{pairs:1,triples:0})
 assert.deepEqual(x.near25,{pairs:0,triples:1})
 assert.throws(()=>coincidences([[0,.005],[0,.005]]))
 assert.throws(()=>coincidences([[0,.006]]))
})
test('unmatched alarms with unchanged totals still charge new calls',()=>{
 const a=matches([[0,.3],[0,.8]],[[0,.3],[0,1.2]],.025)
 const b=matches([[0,.3],[0,.8]],[[0,.8],[0,1.3]],.025)
 assert.deepEqual(movement(a[0],b[0],.025),{ref:2,hits:1,fp:1,gain:1,lost:1,moved:0,introduced:1,removed:1,retained:0})
})
test('paired scoring rejects guessing a previously ringing cymbal',()=>{
 const targets=[0,1,2].map(kind=>({kind,time:.8}))
 const q=Array.from({length:8},(_,mask)=>{
    const truth=[[2,.64],...targets.filter((_,k)=>mask&(1<<k)).map(a=>[a.kind,a.time])]
    const T6=truth.map(([k,t])=>[k,k===1?.805:t])
    const guess=T6.filter(([k])=>k!==2).map(([k])=>[k,.8])
    guess.push([2,.8])
    return {mask,duration:1.6,d:{quiet:true},targets,truth,pred:{T6,guess}}
 })
 for(const w of [25,50]){
   const {out}=groupScore(q,['T6','guess'],w)
   assert.equal(out.T6.trio.adjacent,1)
   assert.equal(out.T6.trio.same,0)
   assert.equal(out.T6.trio.confirmed,1)
   assert.equal(out.guess.trio.same,1)
   assert.equal(out.guess.trio.confirmed,0)
   assert.equal(out.guess.lines[2].raw,4)
   assert.equal(out.guess.lines[2].recovered,0)
   assert.equal(out.guess.lines[2].falseResponse,4)
   assert.equal(out.guess.lines[2].contextLost,8)
 }
})
test('no path to reserved audio from development generator',()=>{
 assert.throws(()=>sourceBank('unreachable','reserve'))
 for(const fold of ['validation','reserve']){
   const all=Array.from({length:192},(_,id)=>design(fold,id))
   assert.equal(new Set(all.map(u=>u.seed)).size,192)
   assert.equal(all.filter(u=>u.quiet).length,96)
   for(const kit of new Set(all.map(u=>u.kit))){
     for(const c of ['repeat','variation','unfamiliar','coupled']){
       const q=all.filter(u=>u.kit===kit&&u.condition===c)
       assert.equal(q.length,24)
       for(const sync of ['exact','offset','spread'])for(const quiet of [true,false]){
          assert.equal(q.filter(u=>u.sync===sync&&u.quiet===quiet).length,4)
       }
     }
   }
 }
})
test('cached adapter round-trips unmodified T6 and preserves independent suppression',()=>{
 const r=random(321),x=new Float32Array(48000)
 for(let i=4600;i<16400;i++)x[i]=(2*r()-1)*Math.exp(-(i-4600)/2300)
 const a=analyse(x)
 assert.deepEqual(a.hits,t6.detect(x))
 const o=compress(a),b=recover(x,o)
 assert.deepEqual(b.signal,a.signal)
 assert.deepEqual(b.hits,a.hits)
 const c=[0,1,2].map(k=>({i:0,k,reason:'test',score:.99}))
 assert.deepEqual(revise(a,c),revise(b,c))
 assert.equal(pack(revise(a,c)).length>=3,true)
 assert.throws(()=>revise(a,[...c,c[0]]))
 assert.throws(()=>revise(a,[{...c[0],score:NaN}]))
 assert.throws(()=>recover(x,{...o,check:'oops'}))
})
