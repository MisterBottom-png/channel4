/** One uninterrupted call per method. The templates and candidate support
 * span the entire input. No periodic scheduling or metrical accompaniment. */
import {strict as assert} from 'node:assert'
import {writeFileSync,readFileSync} from 'node:fs'
import {sha} from '../../inputs.mjs'
import {pair} from '../../metrics.mjs'
import {analyse,revise,kinds,fingerprint} from '../signal.mjs'
import {evidence,changes} from './experiment.ts'
import {training,scene} from './stimuli.mjs'

const [root,dest,size='180']=process.argv.slice(2)
const seconds=Number(size),fs=48000
assert(Number.isInteger(seconds)&&seconds>=10&&seconds<=240)
const kits=training(root)
function track(){
   const x=new Float32Array(seconds*fs),truth=[]
   let start=0
   const voices=kits[0].map((list,i)=>list[2+i])
   for(let j=0;start<x.length;j++){
      const q=scene(kits,2400+2*j,j%3===0?'varied':'repeat',voices)
      const clip=q.render([7,3,7,5,7,6,0][j%7])
      x.set(clip.x.subarray(0,x.length-start),start)
      for(const [k,t] of clip.truth)if(t+start/fs<seconds)truth.push([k,t+start/fs])
      start+=clip.x.length
   }
   return {x,truth}
}
const {x,truth}=track()
const results={}
function time(key,fn){
   const before=performance.now(),u=process.cpuUsage()
   const v=fn()
   const ms=performance.now()-before,d=process.cpuUsage(u)
   results[key]={ms,cpuMs:(d.user+d.system)/1000,maxRssKiB:process.resourceUsage().maxRSS}
   return v
}
const a=time('T6',()=>analyse(x))
const calls={T6:a.hits}
for(const key of ['full','rate']){
   let reports,edits
   calls[key]=time(key,()=>{
      reports=evidence(a.signal,key)
      edits=changes(a.signal,reports,key)
      return revise(a,edits)
   })
   if(process.argv.includes('--trace'))for(const {i,k} of edits){
      const r=reports.find(t=>t.i===i&&t.k===k)
      const distance=1000*Math.min(...truth.filter(([j])=>k===j).map(([,t])=>Math.abs(t-r.t/200)))
      console.log(key,Math.round(distance),JSON.stringify(r,(_,n)=>typeof n==='number'?+n.toFixed(3):n))
   }
   const all=new Set(calls[key].map(h=>h.kind+'-'+h.peak))
   assert(a.hits.every(h=>all.has(h.kind+'-'+h.peak)))
}
for(const [name,list] of Object.entries(calls))for(const window of [25,50]){
   results[name][window]=kinds.map((kind,k)=>{
      const times=truth.filter(([j])=>j===k).map(([,t])=>t)
      const found=list.filter(h=>h.kind===kind).map(h=>h.peak)
      const base=a.hits.filter(h=>h.kind===kind).map(h=>h.peak)
      const m=pair(times,found,window/1000).matches
      const prior=pair(times,base,window/1000).matches
      const ids=new Set(m.map(r=>r.i)),old=new Set(prior.map(r=>r.i))
      return {hits:m.length,total:times.length,false:found.length-m.length,
       gains:m.filter(r=>!old.has(r.i)).length,losses:prior.filter(r=>!ids.has(r.i)).length}
   })
}
const source=Object.fromEntries(['experiment.ts','spectrum.ts','wave.ts','elastic.ts','scale.mjs','stimuli.mjs','../signal.mjs']
   .map(k=>[k,sha(readFileSync(new URL(k,import.meta.url)))]))
const output={node:process.version,detector:fingerprint,source,seconds,frames:a.signal.frames.length,
  events:a.hits.length,references:truth.length,results}
console.log(JSON.stringify(output))
writeFileSync(dest,JSON.stringify(output,null,2)+'\n',{flag:'wx'})
