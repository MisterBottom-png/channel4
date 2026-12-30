import test from 'node:test'
import {strict as assert} from 'node:assert'
import {fixed} from '../../triple/lock6.mjs'
import {sha} from '../../inputs.mjs'
import {local as base} from '../local.ts'
import {current,local,release} from './transfer.ts'
import {decode} from './decoder.ts'
import {individual} from './sites.mjs'
import {matches} from '../matches.mjs'
import {corroborated} from './orthogonal/conditional.ts'

const t6=fixed().data.wire
function body(wave){
   const b=Buffer.alloc(7434+60)
   Buffer.from(t6.data,'base64').copy(b)
   b.write('T7',7434)
   b.set([2,0,0,wave],7436)
   return b
}
const wire=b=>({data:b.toString('base64'),digest:sha(b)})
test('two incompatible waveform policies have distinct envelopes',()=>{
   assert.equal(current,local)
   for(const mask of [0,2,4,6]){
      const raw=body(mask),m=wire(raw)
      const d=release(m)
      assert.equal(d.wave,mask)
      assert.equal(d.active,0)
      assert.equal(d.size,10080)
      assert.throws(()=>decode(m))
      raw[7436]=1
      assert.equal(decode(wire(raw)).wave,mask)
      assert.throws(()=>release(wire(raw)))
      assert.throws(()=>release({...m,digest:sha(raw)}))
      assert.throws(()=>release({...m,auxiliary:1}))
   }
   for(const value of [1,3,7,128])assert.throws(()=>release(wire(body(value))))
   assert.throws(()=>release(wire(Buffer.concat([body(2),Buffer.alloc(31000)]))))
})
test('mono, stereo, silence and fallback all preserve an exact A/B clock',()=>{
   const r=new Float32Array(48000),q=r.slice()
   for(let i=9600;i<13440;i++){r[i]=Math.exp(-(i-9600)/1720)*.62*Math.sin(i*.012);q[i]=r[i]*.6}
   const empty=r.slice().fill(0)
   for(const [a,b] of [[r,q],[r,r],[empty,empty]]){
      const o=base(t6,a,b)
      const ref=current(wire(body(6)),a,b)
      assert.equal(ref.fallback,false)
      assert.deepEqual(o.frames,ref.frames)
      assert.deepEqual(o.hits,ref.base)
      assert.deepEqual(o.hits,ref.hits)
      const bad=wire(body(2))
      bad.digest='0'.repeat(64)
      const alt=current(bad,a,b,t6)
      assert.equal(alt.fallback,true)
      assert.deepEqual(o.hits,alt.hits)
      assert.throws(()=>current(bad,a,b))
   }
})
test('a rival explanation can only block, never create a new snare',()=>{
   const valid={held:.035,early:.01,late:.01}
   assert(corroborated({competitor:240,full:valid}))
   assert(corroborated({competitor:null,full:{}}))
   for(const part of [{early:0},{late:-.03},{held:.0349}])
      assert(!corroborated({competitor:0,full:{...valid,...part}}))
})
test('attribution uses reference identity and distinguishes replaced errors',()=>{
   const ref=[[0,.4],[0,.8],[0,1.3]]
   const a=matches(ref,[[0,.40],[0,.81],[0,1.5],[0,1.9]],.05)[0]
   const b=matches(ref,[[0,.78],[0,1.3],[0,1.5],[0,1.6]],.05)[0]
   assert.deepEqual(individual(a,b,.05),{gain:[1.3],lost:[.4],moved:[.8],introduced:[1.6],removed:[1.9]})
})
