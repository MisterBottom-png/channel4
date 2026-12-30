import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {project,propose} from './experiment.ts'

// Numerical fixtures exercise interpolation and degeneracies only. No
// physical or musical conclusion is drawn from these artificial vectors.
test('projection recovers fractional displacements and signed scaling',()=>{
 const y=Float32Array.from({length:1200},(_,i)=>
    Math.sin(.227*i)+.3*Math.sin(.53*i)+.5*Math.sin(.00037*i*i))
 const center=300
 for(const [delta,gain] of [[-8.37,1.3],[5.82,-.7],[.5,2],[0,.25]]){
    const d=Math.floor(delta),f=delta-d
    const x=Float32Array.from(y,(_,i)=>gain*(y[i+d]*(1-f)+y[i+d+1]*f)||0)
    const q=project(x,center,y,center,-24,168,true)
    const m=project(x,center,y,center,-24,168,false)
    assert(Math.abs(q.offset+q.fraction-center-delta)<1e-5)
    assert(Math.abs(q.gain-gain)<1e-5)
    assert(q.share>.99999&&q.share>=m.share-1e-12)
 }
})

test('zero-energy projections never manufacture evidence',()=>{
 const x=new Float32Array(1500)
 const q=project(x,220,x,300,10,90,true)
 assert.equal(q.gain,0)
 assert.equal(q.share,0)
})

test('silence and an isolated event leave all supplied decisions untouched',()=>{
 const pcm=new Float32Array(12000),left=new Float32Array(48000)
 const frames=new Int32Array([0,24,51,80,155,199])
 const signal={pcm,left,right:left,frames,scores:new Float64Array(18),
    accepted:new Uint8Array(18),cuts:[.51,.57,.41]}
 signal.scores[9]=.96
 signal.accepted[9]=1
 for(const level of [0,.5]){
    pcm[80*60]=level
    const before=structuredClone(signal)
    assert.deepEqual(propose(signal),[])
    assert.deepEqual(signal,before)
 }
})
