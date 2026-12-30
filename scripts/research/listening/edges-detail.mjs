/** Freeze the decoder refinement after the first validation. No training.
 * Do not change the first search script to generate second-round results. */
import {unseal,seal,sha} from './inputs.mjs'
import {vector} from './edges-input.mjs'
import {geometry} from './edges-trials.ts'
import {strict as assert} from 'node:assert'
import {deflateRawSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
const [src,dest]=process.argv.slice(2)
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const fields=rows.map(({p,roles})=>geometry(vector(p),vector(roles)))
const forecasts={'fixed_0.75_8':rows.map(r=>r.borders)}
function recover({peaks,p},eta,gap,adapt,sub,shape){
 const selected=[]
 const candidates=peaks.map(v=>{
   const {x,role,local,global,prominence}=v
   const boost=eta*(role-.42)
   const novelty=.14*(.19-local)+.16*(prominence-.74)+.05*global
   const score=x+boost+(shape?novelty:0)
   return {...v,score}
 }).sort((a,b)=>b.score-a.score)
 const choose=threshold=>{
   selected.length=0
   for(const a of candidates){
     if(a.score<threshold)break
     if(selected.every(b=>{
       const dx=Math.abs(a.i-b.i)
       if(dx>=gap*4)return true
       if(!adapt||dx<9)return false
       let low=1
       for(let i=Math.min(a.i,b.i)+1;i<Math.max(a.i,b.i);i++)low=Math.min(low,p[i])
       const ratio=dx/(4*gap)
       return low<.2+ratio*.22&&Math.min(a.x,b.x)>.93-.17*ratio
     }))selected.push(a)
   }
   return selected.map(v=>(sub?v.mid:v.i)*.25).sort((a,b)=>a-b)
 }
 return choose
}
for(const gap of [3.5,6.5,8,10])for(const adapt of [0,1])for(const sub of [0,1])for(const eta of [0,.16,.31,.48])for(const shape of [0,1]){
 const opt='r'+Math.round(eta*100)+(adapt?'a':'')+(sub?'q':'')+(shape?'s':'')
 const solve=fields.map(f=>recover(f,eta,gap,adapt,sub,shape))
 for(const step of [625,650,675,700,725,750,775,800]){
   const threshold=step*.001
   forecasts[opt+'_'+threshold+'_'+gap]=solve.map(f=>f(threshold))
 }
}
const script=path=>sha(file('scripts/research/listening/'+path))
const raw=deflateRawSync(JSON.stringify(forecasts))
seal(dest,{activations:sha(file(src)),script:script('edges-detail.mjs'),code:script('edges-trials.ts'),n:rows.length,forecasts:raw.toString('base64')})
console.log('Sealed',Object.keys(forecasts).length,raw.length)
