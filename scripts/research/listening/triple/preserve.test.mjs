import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {covered} from './preserve.ts'
test('same-family rise protection uses the original time, nominal cutoff, and class gap',()=>{
 const frames=[0,5,12,17,18,21,26,32]
 const xs=frames.map(frame=>({frame}))
 const p=new Float64Array(3*xs.length)
 p[7]=.6;p[8]=.7;p[3]=.8
 const original=p.slice(),q=[.8,.6,.7]
 for(let mode=0;mode<3;mode++)for(const upperOnly of [false,true]){
    const y=covered(xs,p,q,mode,upperOnly)
    for(let j=0;j<y.length;j++){
       const k=j%3,i=Math.floor(j/3)
       const keep=mode!==0&&(!upperOnly||k>0)&&frames.some((v,r)=>p[3*r+k]>=q[k]&&
         (mode===1?i===r:Math.abs(v/200-frames[i]/200)<[.070,.040,.026][k]))
       assert.equal(y[j],Number(keep))
    }
    assert.deepEqual(p,original)
 }
})
