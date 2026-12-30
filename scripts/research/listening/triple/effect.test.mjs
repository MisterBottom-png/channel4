import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {factorial,measures} from './effect.mjs'
import {mixtures} from './mixtures.mjs'
import {paths} from './feed.mjs'
import {even} from './wire6.mjs'

const added=[0,1,2].map(kind=>({kind,time:.4,level:.4,source:'probe',weak:kind===1}))
const previous={kind:2,time:.21}
const tags=Array.from({length:8},(_,mask)=>{
   const actors=[previous,...added.filter(a=>mask&(1<<a.kind))]
   return {seed:7091,mask,kit:'synthetic',duration:1,actors,truth:actors.map(a=>[a.kind,a.time]),added,digest:'fixed'}
})
test('paired response cannot borrow an old cymbal or a guess from a pair missing a hit',()=>{
 const exact=tags.map(a=>a.truth)
 const a=factorial(tags,exact,.05)
 assert.deepEqual(a.triple.clean,[1,1,1])
 assert.equal(a.triple.causal,1)
 assert.equal(a.triple.same,1)
 const b=structuredClone(exact)
 b[5].push([1,.414])
 let res=factorial(tags,b,.05)
 assert.equal(res.triple.complete,1)
 assert.equal(res.triple.causal,0)
 assert.deepEqual(res.triple.clean,[1,0,1])
 b[7]=b[7].slice(0,-1)
 res=factorial(tags,b,.05)
 assert.equal(res.triple.complete,0)
 assert.deepEqual(res.triple.matched,[1,1,0])
 assert.equal(res.effects['pair-to-triple'][1].removed[1],1)
})
test('strict tolerance and simultaneous matching use the original clock',()=>{
 const calls=structuredClone(tags.map(a=>a.truth))
 calls[7][2][1]+=.048
 const a=measures(tags,calls)
 assert.deepEqual(a.counts[1],[4,4,4,3,0])
 assert.equal(a.details[50].extra.triple.complete,1)
 assert.equal(a.details[50].extra.triple.same,0)
 assert.equal(a.details[25].extra.triple.complete,0)
 const wrong=tags.map(t=>structuredClone(t))
 wrong[6].added[1].level*=.5
 assert.throws(()=>factorial(wrong,calls,.05))
})
test('selection never loads a reserved panel or an earlier diagnostic',()=>{
 for(const key of ['kit-reserve','blind','diagnostic','hidden','stress-fresh','reserved','../../diagnostic']){
   assert.throws(()=>paths('.','.',key))
 }
 assert.throws(()=>mixtures('.','kit-reserve'))
 assert.throws(()=>mixtures('.','kit-dev',true))
})
test('signed quantizer rounds halfway values to even in both directions',()=>{
 for(const [x,y] of [[-.5,0],[.5,0],[-1.5,-2],[1.5,2],[-2.5,-2],[2.5,2],[3.6,4]])assert.equal(even(x),y)
})
