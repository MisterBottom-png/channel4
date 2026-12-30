/** Small, offline invariants. PCM and the fitted dictionaries are never written. */
import {strict as assert} from 'node:assert'
import {analyse,revise,kinds} from '../signal.mjs'
import {propose} from './experiment.ts'
import {training,scene} from './stimuli.mjs'

const bank=training(process.argv[2])
const silence=new Float32Array(2*48000)
assert.deepEqual(propose(analyse(silence).signal),[])
const short=bank[0][2][0].slice(0,4800)
assert.deepEqual(propose(analyse(short).signal),[])
let count=0
for(const mode of ['repeat','varied','takes']){
   const group=scene(bank,0,mode)
   for(const mask of [3,7]){
      const {x}=group.render(mask)
      const a=analyse(x),s=a.signal,old=s.scores.slice()
      const edits=propose(s)
      assert.deepEqual(propose(s),edits)
      // The larger-channel rule must not cancel an opposite phase pair.
      assert.deepEqual(propose({...s,right:x.map(v=>-v)}),edits)
      assert.deepEqual(propose({...s,left:new Float32Array(x.length),right:x}),edits)
      assert.deepEqual(s.scores,old)
      for(const {i,k,score} of edits){
         assert(!s.accepted[3*i+k])
         assert(s.accepted.subarray(3*i,3*i+3).some(Boolean))
         assert(score>s.cuts[k]&&score<=1)
         assert(s.frames[i]/200<a.duration)
      }
      for(const offset of [-.01,0,.01]){
         const cuts=s.cuts.map(v=>v+offset)
         const base=revise(a,[],cuts),test=revise(a,edits,cuts)
         for(const b of base)assert(test.some(q=>q.kind===b.kind&&q.peak===b.peak))
         for(const e of edits)assert(test.some(q=>q.kind===kinds[e.k]&&q.peak===s.frames[e.i]/200))
      }
      count+=edits.length
   }
}
assert(count>0,'Inert proposal function')
console.log('short and silent inputs, phase, channel choice, determinism and contact preservation passed',count)
