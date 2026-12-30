/** Instruments absent by documented ensemble, no onset timing labels.
 * An instrumental onset may be a valid visual gesture. It is not a drum. */
import {readFileSync as file} from 'node:fs'
import {unseal,seal,sha} from './inputs.mjs'
import {quantile} from './metrics.mjs'
const [src,dest]=process.argv.slice(2)
const {rows,lock}=unseal(src)
const results={}
for(const mode of [...new Set(rows.map(r=>r.mode))]){
 const part=rows.filter(x=>x.mode===mode)
 const sum=f=>part.reduce((s,x)=>s+f(x),0)
 const duration=sum(x=>x.seconds)
 const models=['signal','old','candidate'].map((name,k)=>{
   const count=[0,1,2].map(j=>sum(x=>x.total[k][j]))
   const perMinute=count.map(t=>t*60/duration)
   const medianMsPerSecond=quantile(part.map(x=>x.ms[k]/x.seconds))
   return {name,count,perMinute,all:perMinute.reduce((s,x)=>s+x,0),medianMsPerSecond}
 })
 const total=(x,k)=>x.total[k].reduce((a,b)=>a+b,0)
 const paired=[-1,0,1].map(s=>sum(x=>+(Math.sign(total(x,2)-total(x,1))===s)))
 results[mode]={n:part.length,duration,models,paired,rows:part}
 console.log(mode,part.length,...models.map(m=>m.all.toFixed(2)),paired)
}
seal(dest,{results,lock,source:sha(file(src)),script:sha(file(new URL(import.meta.url)))})
