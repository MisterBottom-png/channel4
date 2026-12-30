import test from 'node:test'
import {strict as assert} from 'node:assert'
import {fixed} from '../../triple/lock6.mjs'
import {decode} from './decoder.ts'
import {eligible,gate,edits} from './actions.ts'
import {archive} from './observation.ts'
import {local} from './runtime.ts'
import {analyse,fingerprint,t6} from '../signal.mjs'
import {sha} from '../../inputs.mjs'
import {collectInput} from '../../../../../src/music/tiles.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {fields} from '../../quiet/fields.ts'

const {data}=fixed()
const body=Buffer.from(data.wire.data,'base64')
const wire=b=>({data:b.toString('base64'),digest:sha(b)})
function fixture(){
   const b=Buffer.alloc(7434+60+8+2+9+9)
   body.copy(b)
   b.write('T7',7434)
   b.set([1,1,1,0],7436)
   b[7440]=3
   b.writeFloatLE(4,7446)
   b.writeFloatLE(-4,7454)
   b.writeUInt16LE(1,7494)
   b[7496]=1
   b.writeUInt16LE(993,7502)
   b[7504]=2
   b.writeFloatLE(.5,7505)
   b[7513]=2
   b.writeFloatLE(1.5,7514)
   b.writeFloatLE(-.75,7518)
   return b
}
function signal(){
   const frames=Int32Array.from([1,2,3,4,15,16,30,31,42,45,59,61,62,68,85])
   const scores=new Float64Array(3*frames.length)
   return {frames,scores,cuts:t6.cuts.slice(),accepted:new Uint8Array(scores.length)}
}
test('frozen prefix, complete payload integrity, serialized limit and coefficient order',()=>{
   assert.equal(sha(JSON.stringify(data.wire)+'\n'),fingerprint)
   const b=fixture(),m=wire(b)
   const d=decode(m),f=new Float32Array(996),out=new Float64Array(3)
   assert.equal(d.size,JSON.stringify(m).length+1)
   assert.deepEqual(d.columns,[993])
   assert.equal(d.macs,2)
   f[993]=.25
   d.score(f,new Float64Array(3),0,out)
   assert.equal(out[0],3*Math.tanh(.25)-.75)
   assert.throws(()=>decode({...m,digest:'0'.repeat(64)}))
   for(const pos of [0,7000,7435,7436,7437,7438,7439,7440,7441,7494,7503]){
      const q=Buffer.from(b);q[pos]=255
      assert.throws(()=>decode(wire(q)),String(pos))
   }
   for(const pos of [7442,7505,7518]){
      const q=Buffer.from(b);q.writeFloatLE(NaN,pos)
      assert.throws(()=>decode(wire(q)))
   }
   for(const k of [1,32,7434,7494,b.length-1])assert.throws(()=>decode(wire(b.subarray(0,k))))
   assert.throws(()=>decode(wire(Buffer.concat([b,Buffer.alloc(40000)]))))
   assert.throws(()=>decode(wire(Buffer.concat([b,Buffer.alloc(1)]))))
})
test('conservative windows and lower threshold agree with a quadratic reference',()=>{
   const s=signal()
   for(let i=0;i<600;i++){
      for(let j=0;j<s.scores.length;j++){
         const h=(81*i+271*j+i*j)%131
         s.scores[j]=h<12?s.cuts[j%3]+(h-5)*.003:0
      }
      const slots=eligible(s)
      for(let j=0;j<s.scores.length;j++){
         const k=j%3,i=Math.floor(j/3)
         const nearby=[...s.frames.keys()].filter(x=>Math.abs(s.frames[i]-s.frames[x])<=14&&s.scores[3*x+k]>=s.cuts[k]-.010001)
         assert.equal(slots[j],!nearby.length?1:nearby.length===1&&nearby[0]===i?-1:0)
      }
   }
})
test('only independent corroboration opens the two-companion gate',()=>{
   const s=signal()
   for(let k=0;k<3;k++){
      s.scores.fill(0)
      assert(!gate(s,0,k,3))
      s.scores[k]=.03
      assert(gate(s,0,k,3))
      assert(!gate(s,0,k,1)&&!gate(s,0,k,4))
      const a=(k+1)%3,b=(k+2)%3
      s.scores[a]=s.cuts[a]
      assert(gate(s,0,k,1)&&!gate(s,0,k,2))
      s.scores[b]=s.cuts[b]
      assert(gate(s,0,k,2))
   }
})
test('isolated changes share neither timing conflicts nor iteration state',()=>{
   const s=signal(),d=decode(wire(fixture()))
   s.scores[0]=s.cuts[0]
   const values=s.scores.slice()
   const z=new Float64Array(s.scores.length)
   z[0]=-6
   z[3]=9 // cannot take the slot opened by the rejection
   z[5*3]=7
   z[6*3]=8
   z[7*3]=8
   z[8*3]=8
   z[10*3]=4 // tie at threshold
   assert.deepEqual(edits(d,s,z,[]).map(q=>[q.i,q.k]),[[0,0],[6,0]])
   assert.deepEqual(values,s.scores)
   const extra={i:5,k:0,score:.85,reason:'test'}
   assert.deepEqual(edits({...d,wave:1},s,z,[extra]).map(q=>q.i),[0,5,7])
})
function noises(){
   const a=new Float32Array(48000*2)
   let r=7331
   for(const at of [0,14003,29111,42191,55993,74995,83201])for(let i=0;i<3600;i++){
      r=(Math.imul(r,1664525)+1013904223)>>>0
      a[at+i]=Math.exp(-i/610)*(r/2**32-.5)
   }
   return a
}
test('one-pass observation is transparent to T6 and selected values do not depend on other heads',()=>{
   const left=noises(),right=left.map((q,i)=>i%6?q:-q)
   for(const second of [left,right]){
      const b=analyse(left,second)
      assert(b.hits.length>0)
      const {pcm,air}=collectInput(left,second)
      const input=fields(pcm,12000,air)
      const indices=[2,18,358,368,372,451,541,553,616,618,680,681,800,863,960,993,994,995]
      const capture=c=>archive(t6,c,input,pcm.length/12000,()=>patches(left,second),lowPitch(pcm))
      const all=capture(Array.from({length:996},(_,i)=>i))
      const some=capture(indices)
      assert.deepEqual(b.signal.scores,all.signal.scores)
      assert.deepEqual(b.signal.scores,some.signal.scores)
      assert.deepEqual(b.hits,all.hits)
      assert.deepEqual(b.hits,some.hits)
      const full=all.reader(),trim=some.reader()
      for(let i=0;i<input.length;i++){
         const x=full(i),y=trim(i)
         assert(x.every(Number.isFinite))
         for(const j of indices)assert.equal(x[j],y[j])
      }
   }
})
test('no change at neutral policy and explicit fallback on corrupt payload',()=>{
   const a=noises(),orig=analyse(a)
   const m=wire(fixture())
   const q=local(m,a)
   assert.equal(q.fallback,false)
   assert.deepEqual(q.hits,orig.hits)
   assert.deepEqual(q.base,orig.hits)
   assert.throws(()=>local({...m,digest:'bad'},a))
   const t=local({...m,digest:'bad'},a,a,data.wire)
   assert.equal(t.fallback,true)
   assert.deepEqual(t.hits,orig.hits)
   assert.deepEqual(a,noises())
})
