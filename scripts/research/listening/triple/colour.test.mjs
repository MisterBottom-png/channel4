import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {B,PLANE,PATCH} from '../ghost/patch.ts'
import {colour,COLOUR} from './colour.ts'

test('inter-band timing ignores a common envelope and detects opposed movement',()=>{
 const put=colour(),m=new Float32Array(PATCH),out=new Float32Array(2*COLOUR)
 for(let t=0;t<8;t++)for(let j=0;j<B;j++){
    m[t*B+j]=(j+1)*[1,2,3,7,3,2,1,1][t]
    m[PLANE+t*B+j]=m[t*B+j]*.125
 }
 put(m,out)
 for(let i=0;i<8;i++)for(let j=0;j<6;j++)assert.ok(Math.abs(out[i*8+j])<1e-6)
 m[2*B+12]*=4
 m[4*B+10]*=4
 put(m,out,COLOUR)
 assert.ok(out[COLOUR+7*8]>.3&&out[COLOUR+5*8]<-.3)
 const other=new Float32Array(COLOUR)
 put(m.map(x=>.125*x),other)
 assert.ok(other.every((x,j)=>Math.abs(x-out[COLOUR+j])<1e-5))
})

test('inter-band evidence at silence has no carry-over and cannot overwrite adjacent frames',()=>{
 const put=colour(),f=new Float32Array(COLOUR+2).fill(10),m=new Float32Array(PATCH)
 put(m.fill(.02),f,1)
 put(m.fill(0),f,1)
 const expected=new Float32Array(COLOUR)
 colour()(m,expected)
 assert.deepEqual(f.subarray(1,-1),expected)
 assert.ok(expected.every(x=>Number.isFinite(x)&&Math.abs(x)<=1))
 assert.equal(f.at(-1),10)
 assert.equal(f[0],10)
 assert.throws(()=>put(m,f,3))
 assert.throws(()=>put(m.subarray(1),f))
})
