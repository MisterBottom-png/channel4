import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {lowPitch,BOTTOM} from './low-pitch.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {mono12k} from '../../../../src/music/input.ts'

test('low motion stays sample-synchronous at front, seams and final short tile',()=>{
 const x=Float32Array.from({length:95123},(_,i)=>(i%173===0?.8:i%503===0?.04:0))
 const a=collectInput(x).pcm
 assert.deepEqual(a,mono12k(x))
 const r=lowPitch(a)
 for(const i of [0,5,21,76,77,182,374,396]){
   const b=new Float32Array(BOTTOM)
   const z=new Float32Array(BOTTOM)
   r(i,b);lowPitch(a)(i,z)
   assert.deepEqual(b,z)
   assert.ok(b.every(n=>Number.isFinite(n)&&Math.abs(n)<=1))
 }
 assert.throws(()=>r(0,new Float32Array(BOTTOM)))
})
test('steady and falling laboratory tones are distinct after gain changes',()=>{
 function field(fall,gain){
   const a=Float32Array.from({length:12000},(_,i)=>{
      const t=i/12000
      return gain*Math.sin(2*Math.PI*(t*170-fall*(t-.5)**2))
   })
   const v=new Float32Array(BOTTOM)
   lowPitch(a)(100,v)
   return v
 }
 const a=field(0,.3),b=field(210,.3),c=field(210,.003)
 assert.ok(Math.abs(a[62])<.01&&b[62]<-.7)
 assert.ok(Math.abs(c[62]-b[62])<1e-4)
})
