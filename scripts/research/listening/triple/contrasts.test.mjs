import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {confidence,interval} from './contrasts6.mjs'
import {assess} from './judge6.mjs'
import {panels} from './transfer6.mjs'

test('paired intervals keep every matched group together and separate the two kits',()=>{
 const note=(s,a)=>({found:[1,s,1],back:[0,a,0],true:[1,s&&!a?1:0,1],all:s,shared:s})
 const r=confidence([[[note(0,0)],[note(1,1)]],[[note(0,0)],[note(1,0)]]],40)
 assert.deepEqual(r.strata,[1,1])
 assert.deepEqual(r.intervals.minimum.bounds,[1,1])
 assert.deepEqual(r.intervals.complete.bounds,[1,1])
 assert.deepEqual(r.intervals.causal.bounds,[.5,.5])
 assert.deepEqual(r.intervals.guessSnare.bounds,[.5,.5])
 assert.throws(()=>interval('case',{extra:{},trial:[1]},{extra:{},trial:[1]}))
})

test('anonymous substitution ledger charges different mistakes even when counts tie',()=>{
 assert(!panels.includes('kit-dev'))
 const tag={duration:1,truth:[[0,.1]]}
 const same=[[0,.1]]
 const p={cuts:[.5,.5,.5],key:'unit',count:3,rows:[{n:3,offset:0,outcome:{
   base:[...same,[1,.2]],float:same,test:[...same,[1,.4]]}}]}
 const v=assess(p,[tag],new Float64Array([
    20,.8,0,0,.8,0,0,.8,0,0,
    40,0,.8,0,0,0,0,0,0,0,
    80,0,0,0,0,0,0,0,.8,0
 ]))
 for(const d of [25,50]){
    assert.deepEqual(v.incidents.test[d][0].errors[1],{new:1,removed:1,retained:0,gained:0,lost:0})
    assert.equal(v.models.test.out[d].body.total.hits,1)
    assert.equal(v.models.base.out[d].body.total.extra,v.models.test.out[d].body.total.extra)
 }
 assert.deepEqual(v.delta.flips,[0,1,0])
})
