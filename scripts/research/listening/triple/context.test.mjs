import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {supported,envelope} from './correction.ts'
import {D} from './bands.ts'

test('overlap contexts depend only on original local evidence',()=>{
 const p=new Float64Array([1,1,1,.75,.0625,.125,1,1,1])
 const f=new Float32Array(D)
 f[6]=-.75
 f[7]=0
 f[8]=.75
 assert.equal(supported(p,3,2,f,-.75),true)
 assert.equal(supported(p,3,2,f,-1.25),false)
 assert.equal(supported(p,3,2,f,1.5),true)
 assert.equal(supported(p,3,2,f,1.625),false)
 assert.equal(supported(p,3,2,f,2.5625),true)
 assert.equal(supported(p,3,2,f,-2.5625),false)
 assert.equal(supported(p,3,2,f,3.1875),false)
 assert.equal(supported(p,3,2,f,4.0625),true)
 assert.equal(supported(p,3,2,f,5.25),true)
 assert.equal(supported(p,3,2,f,6.5625),false)
 for(const op of [0,.5,-.5,1.125,2.375,-3.5625,4.75,5.875,-6.5]){
    const v=supported(p,3,2,f,op)
    p[5]=1-p[5]
    assert.equal(supported(p,3,2,f,op),v)
 }
})
test('additional ratio and contour inputs never overwrite the existing feature bank',()=>{
 const x=Float32Array.from({length:361},(_,i)=>(i%256)/256)
 const f=new Float32Array(D+64).fill(5.5)
 envelope(x,f)
 assert.ok(f.slice(0,D).every(v=>v===5.5))
 const indices=[...Array.from({length:54},(_,i)=>307+i),...Array.from({length:5},(_,i)=>[167+34*i,161+34*i]).flat()]
 assert.deepEqual([...f.slice(D)],indices.map(i=>2*x[i]-1))
})
