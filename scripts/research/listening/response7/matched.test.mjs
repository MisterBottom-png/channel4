import test from 'node:test'
import {strict as assert} from 'node:assert'
import {random} from '../controls.mjs'
import {filter,locate,read,pad,fit,width,space,compare,agreement} from './matched.ts'
import {propose,sites,observations} from './rival.ts'

test('the signed search recovers both offset signs and never wraps',()=>{
 const rng=random(84719)
 const x=Float32Array.from({length:width},()=>rng()-.5)
 for(const shift of [-pad,-487,0,14,240,pad]){
    const y=new Float32Array(width+2*pad)
    y.set(x.map(v=>.125*v),pad+shift)
    const r=locate(filter(x),read(y),space())
    assert.equal(r.at,pad+shift)
    const q=compare(x,y,r.at)
    assert(Math.abs(q.gain-.125)<1e-8)
    for(const n of [q.early,q.late,q.held,agreement(x,y,r.at)])assert(n>.9999999)
    assert(r.contrast>8)
 }
})
test('a later unpredicted tail fails the fixed-gain check',()=>{
 const rng=random(3713)
 const x=Float32Array.from({length:width},()=>rng()-.5)
 const y=new Float32Array(width+2*pad)
 y.set(x.slice(0,fit),pad)
 const q=compare(x,y,pad)
 assert(q.corr>.99&&q.gain>.99)
 assert(q.early<0&&q.late<0&&q.held<0)
})
test('a quiet strike must have separate support, and no energy is a no-op',()=>{
 for(const size of [0,1,5,48000]){
    const left=new Float32Array(size)
    const a={left,right:left,pcm:left,frames:Int32Array.from([0,44,126,180]),
          scores:Float64Array.from([1,0,0,1,0,0,0,1,0,0,1,0]),cuts:[.5,.57,.41],
          accepted:Uint8Array.from([1,0,0,1,0,0,0,1,0,0,1,0])}
    assert.deepEqual(propose(a),[])
    assert.deepEqual(observations(a,true,true),{direct:[],residual:[],iterative:[]})
    a.accepted.fill(1)
    assert.deepEqual(sites(a).banks,[[],[],[]])
 }
})
