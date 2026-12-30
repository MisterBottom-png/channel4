/** Selection sees validation only. The held branch accepts one operating
 * point per technique and does not search for a new threshold. */
import * as standard from './bursts.mjs'
import * as broad from './responses.mjs'
import * as noisy from './nuisance.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from './inputs.mjs'
import {pair,pool,report,mean} from './metrics.mjs'
const [src,dest]=process.argv.slice(2)
const {source,split,sets,grid,cost,lock}=unseal(src)
const selecting=split==='validation'
assert.equal(!!lock,!selecting)
assert.equal(sets.length,3)
const names=standard.kinds,groups=[]
for(const [i,set] of sets.entries()){
 const seeds=[standard.seeds,broad.subset,noisy.seeds][i]
 const generate=[standard.generate,broad.generate,noisy.make][i]
 assert.deepEqual(set.rows.map(x=>x.seed),seeds(split))
 const rows=set.rows.map(row=>{
   const {x,events,mode}=generate(row.seed,split)
   assert.equal(sha(x),row.digest)
   return {...row,negative:events.length===0,mode,gt:names.map(k=>events.filter(e=>e.kind===k).map(e=>e.t))}
 })
 if(i===2&&!selecting)groups.push(rows.slice(64),rows.slice(0,64))
 else groups.push(rows)
}
const cuts={},results={}
for(const [key,gridSet] of Object.entries(grid)){
 if(!selecting)assert.equal(gridSet.length,1)
 const count=(r,k,i,tol=.05)=>pair(r.gt[k],r.events[key][i].filter(n=>n%3===k).map(n=>Math.floor(n/3)/200),tol)
 const each=(part,k,i,tol)=>report(pool(part.map(r=>count(r,k,i,tol))))
 const seconds=part=>part.reduce((s,x)=>s+x.duration,0)
 const idle=(part,k,i)=>60*each(part,k,i).detected/seconds(part)
 let valid=true
 const best=names.map((_,k)=>{
   if(!selecting||gridSet.length===1)return 0
   const ref=results.old.trials[2].rates[k]
   const values=gridSet.map((_,i)=>idle(groups[2],k,i)>Math.max(5/3,1.10*ref)?-1:
     mean(groups.slice(0,2).map(group=>each(group,k,i).f1)))
   const maximum=Math.max(...values)
   if(maximum<0)valid=false
   return values.lastIndexOf(maximum)
 })
 cuts[key]=best.map((i,k)=>gridSet[i][k])
 const trials=groups.map(part=>{
   const family=best.map((i,k)=>each(part,k,i)),tight=best.map((i,k)=>each(part,k,i,.025))
   const macro=part.some(x=>!x.negative)?mean(family.map(x=>x.f1)):null
   const strict=macro===null?null:mean(tight.map(x=>x.f1))
   const rates=best.map((i,k)=>idle(part.filter(t=>t.negative),k,i))
   const rows=part.map(r=>({seed:r.seed,mode:r.mode,duration:r.duration,negative:r.negative,
     by:best.map((i,k)=>report(count(r,k,i)))}))
   return {macro,strict,family,tight,rows,rates,falsePerMinute:rates.reduce((s,x)=>s+x,0)}
 })
 const score=mean(trials.slice(0,2).map(r=>r.macro))
 const errors=trials.flatMap(r=>r.family).reduce((s,e)=>s+e.missed+e.extra,0)
 results[key]={trials,score,errors,valid}
}
const old=results.old.trials
const qualifies=({trials:t,valid})=>selecting&&valid&&t[0].macro>=old[0].macro-.01&&t[1].macro>=old[1].macro+.03&&
 t.slice(0,2).every((e,j)=>e.falsePerMinute<=Math.max(5,2*old[j].falsePerMinute))&&t[2].falsePerMinute<=Math.max(5,1.10*old[2].falsePerMinute)
const sorted=Object.keys(results).sort((a,b)=>results[b].score-results[a].score)
const display=x=>x===null?'--':x.toFixed(4)
for(const name of sorted){
 const e=results[name]
 console.log(name,cuts[name].join('/'),display(e.score),...e.trials.map(t=>[t.macro,t.strict,t.falsePerMinute].map(display).join(' ')),
  qualifies(e)&&cost[name]?'eligible':'')
}
const eligible=sorted.filter(k=>cost[k]&&qualifies(results[k]))
const finalists=eligible.filter(k=>results[k].score>=results[eligible[0]].score-.002)
finalists.sort((a,b)=>cost[a]-cost[b]||results[a].errors-results[b].errors)
const choice=finalists[0]??null
if(selecting)console.log('choice',choice)
seal(dest,{split,source,predictions:sha(file(src)),score:sha(file(new URL(import.meta.url))),lock,choice,eligible,cost,cuts,results})
