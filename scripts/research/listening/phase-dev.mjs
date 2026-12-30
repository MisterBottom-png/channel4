/** Measure sensitivity to the phase of the analysis lattice and the
 * assumed time scale. Resample predictions at the original seconds. Never
 * modify audio, estimate an offset from annotations or condition on an ID. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {deflateRawSync} from 'node:zlib'
import {roster,vector} from './edges-input.mjs'
import {prepare,packageInputs} from './hierarchy-held.mjs'
import {hierarchy} from '../../../src/music/structure-net.ts'
import {sha,seal,unseal} from './inputs.mjs'
import {graph,solveG} from './interval-trial.ts'
const [root,base,dest,id='hdesc24',id2='htcn24']=process.argv.slice(2)
const {records,descriptor,rate}=roster(root,base,'dev')
const list=[id,id2].map(key=>{
  const p=unseal(join(base,'v'+key+'.json'))
  assert.equal(p.group,'dev')
  return {...prepare(base,{id:key}),b:p.rows}
})
const plain=unseal(join(base,'edges-dev.json')).rows
const tests=[
 ['plain',[[0,0,1]]],['blend',[[0,0,.75],[1,0,.25]]],
 ['phase',[[0,0,.5],[0,1,.5]]],['phaseBlend',[[0,0,.375],[0,1,.375],[1,0,.25]]],
 ['early',[[0,0,.5],[0,2,.5]]],['late',[[0,0,.5],[0,3,.5]]],
 ['zoom',[[0,0,.5],[0,2,.25],[0,3,.25]]],['zoomBlend',[[0,0,.375],[0,2,.1875],[0,3,.1875],[1,0,.25]]],
 ['full',[[0,0,.25],[0,1,.25],[0,2,.25],[0,3,.25]]]]
const intervals=[[0,1],[.125,1],[0,1.055],[0,1/1.055]]
const ms=[],forecasts={'fixed_0.75_8':plain.map(row=>row.borders)}
for(const [i,t] of records.entries()){
 const x=descriptor(t)
 const bank=list.map(({b})=>{
   assert.equal(b[i].hash,sha(x))
   return [{p:vector(b[i].p),roles:vector(b[i].roles)}]
 })
 const n=bank[0][0].p.length
 const shifted=(delay,speed)=>{
   const offset=Math.round(delay*rate),hz=rate*speed
   const start=performance.now()
   const {vectors}=packageInputs(x.subarray(12*offset),hz,[list[0].encoder.width])
   const y=hierarchy(list[0].encoder,vectors[list[0].encoder.width])
   const interp=(v,k)=>{
     const out=new Float32Array(k*n)
     const last=v.length/k-1
     for(let j=0;j<n;j++){
       const z=Math.max(0,Math.min(last,(.25*j-offset/rate)*4/speed))
       const a=Math.floor(z)*k,b=Math.ceil(z)*k,f=z-Math.floor(z)
       for(let m=0;m<k;m++)out[j*k+m]=v[a+m]*(1-f)+v[b+m]*f
     }
     return out
   }
   const a={p:interp(y.p,1),roles:interp(y.roles,7)}
   ms.push(performance.now()-start)
   return a
 }
 for(const pair of intervals.slice(1))bank[0].push(shifted(...pair))
 for(const [name,weights] of tests){
   const sum=k=>{
      const a=new Float32Array(bank[0][0][k].length)
      for(let j=0;j<a.length;j++){
        let s=0
        for(const [idx,pass,w]of weights)s+=bank[idx][pass][k][j]*w
        a[j]=s
      }
      return a
   }
   const g=graph(sum('p'),sum('roles'),x,rate)
   for(let j=50;j<=70;j++)(forecasts[name+'_'+j/80+'_8']??=[]).push(solveG(g,'coherent',j/80,.08))
 }
 if(i%20===0)console.log(i)
}
seal(dest,{activations:sha(file(join(base,'v'+id+'.json'))),code:sha(file(new URL(import.meta.url))),intervals,ms,
  models:list.map(v=>v.meta),tests,forecasts:deflateRawSync(JSON.stringify(forecasts)).toString('base64')})
