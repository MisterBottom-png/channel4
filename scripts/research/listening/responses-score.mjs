/** Score after prediction lock. Nothing below fits an onset on reserve. */
import * as standard from './bursts.mjs'
import * as broader from './responses.mjs'
import {unseal,seal,sha} from './inputs.mjs'
import {pair,pool,quantile,report,mean} from './metrics.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
const [src,dest]=process.argv.slice(2)
const {rows,grid,code,split}=unseal(src)
const ids=[standard.seeds(split),broader.subset(split)]
assert.deepEqual(rows.map(x=>x.seed),ids.flat())
const data=ids.map((seeds,n)=>seeds.map(seed=>{
 const a=rows.find(x=>x.seed===seed)
 const {x,events,mode}=(!n?standard:broader).generate(seed,split)
 assert.equal(sha(x),a.digest)
 return {...a,negative:!events.length,mode,gt:standard.kinds.map(k=>events.filter(e=>e.kind===k).map(e=>e.t))}
}))
const results={},cuts={}
for(const [id,table] of Object.entries(grid)){
 const match=(row,k,index,tolerance=.05)=>pair(row.gt[k],row.out[id].events[index].filter(e=>e[0]===k).map(e=>e[1]/200),tolerance)
 const counts=(batch,k,index)=>report(pool(batch.map(x=>match(x,k,index))))
 const best=standard.kinds.map((_,k)=>{
   const values=table.map((_,i)=>mean(data.map(a=>counts(a,k,i).f1)))
   // Prefer higher specificity for exactly tied thresholds.
   return values.lastIndexOf(Math.max(...values))
 })
 cuts[id]=best.map((i,k)=>table[i][k])
 const trials=data.map(group=>{
   const law=tolerance=>best.map((index,k)=>report(pool(group.map(x=>match(x,k,index,tolerance)))))
   const foot=law(.05),strict=law(.025)
   const lines=group.map(x=>({seed:x.seed,mode:x.mode,seconds:x.duration,
    by:best.map((idx,k)=>report(match(x,k,idx))),negative:x.negative,ms:x.out[id].ms}))
   const idle=lines.filter(x=>x.negative)
   const alarms=idle.flatMap(x=>x.by).reduce((s,e)=>s+e.detected,0)
   const falsePerMinute=alarms*60/idle.reduce((s,x)=>s+x.seconds,0)
   return {macro:mean(foot.map(e=>e.f1)),tight:mean(strict.map(e=>e.f1)),foot,strict,lines,
     falsePerMinute,alarms,medianCost:quantile(lines.map(r=>r.ms/r.seconds))}
 })
 const score=mean(trials.map(t=>t.macro))
 results[id]={trials,score}
}
const old=results.old.trials
const qualifies=([a,b])=>a.macro>=old[0].macro-.01&&b.macro>=old[1].macro+.03&&
 [a,b].every((t,i)=>t.falsePerMinute<=Math.max(5,2*old[i].falsePerMinute))
const sorted=Object.keys(results).sort((a,b)=>results[b].score-results[a].score)
const measure=x=>x.toFixed(4)
for(const name of sorted){
 const {trials,score}=results[name]
 console.log(name,cuts[name].join('/'),measure(score),...trials.map(t=>[t.macro,t.tight,t.falsePerMinute].map(measure).join(' ')),
  split==='validation'&&qualifies(trials)?'eligible':'')
}
const eligible=split==='validation'?sorted.filter(name=>qualifies(results[name].trials)):[]
seal(dest,{split,code:{...code,predictions:sha(file(src)),score:sha(file(new URL(import.meta.url)))},eligible,cuts,results})
