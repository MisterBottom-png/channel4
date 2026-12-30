import {generate,kinds} from './bursts.mjs'
import {unseal,sha} from './inputs.mjs'
import {mean,quantile,pool,pair,report} from './metrics.mjs'
import {writeFileSync as save,readFileSync as file} from 'node:fs'
const [src,dest]=process.argv.slice(2)
const {designs,split,code}=unseal(src)
const labels=new Map()
for(const x of designs.analytic.signals){
 const {x:pcm,events,mode}=generate(x.seed,split)
 if(sha(pcm)!==x.digest)throw Error('input hash differs')
 labels.set(x.seed,{mode,events})
}
const results={},selection={}
for(const [name,{threshold,signals}] of Object.entries(designs)){
 const evaluate=(row,k,index)=>{
   const target=labels.get(row.seed).events.filter(x=>x.kind===kinds[k]).map(x=>x.t)
   const pred=row.list[index].filter(x=>x[0]===k).map(x=>x[1])
   return pair(target,pred,.05)
 }
 const lookup=Array.from(kinds,(_,k)=>threshold.map((_,i)=>report(pool(signals.map(s=>evaluate(s,k,i))))))
 const best=lookup.map((list,k)=>{
  if(['f32','f16','i8'].includes(name))return threshold.findIndex(t=>t[k]===selection.shared[k])
  return list.reduce((a,b,i)=>b.f1>list[a].f1?i:a,0)
 })
 const foot=Object.fromEntries(kinds.map((kind,k)=>[kind,lookup[k][best[k]]]))
 const cuts=selection[name]=best.map((n,k)=>threshold[n][k])
 const tracks=signals.map(row=>({seed:row.seed,mode:labels.get(row.seed).mode,ms:row.ms,seconds:row.duration,
  counts:Object.fromEntries(kinds.map((v,k)=>[v,report(evaluate(row,k,best[k]))]))}))
 const modes={}
 for(const mode of new Set(tracks.map(r=>r.mode))){
   const rows=signals.filter(x=>labels.get(x.seed).mode===mode)
   modes[mode]=Object.fromEntries(kinds.map((v,k)=>[v,report(pool(rows.map(x=>evaluate(x,k,best[k]))))]))
 }
 const negative=tracks.filter(x=>x.mode==='negative')
 const extras=Object.values(modes.negative).reduce((a,t)=>a+t.detected,0)
 const falsePerMinute=extras*60/negative.reduce((s,x)=>s+x.seconds,0)
 const medians=Array.from({length:4},(_,j)=>quantile(tracks.map(r=>r.ms[j]/r.seconds)))
 const macro=mean(Object.values(foot).map(o=>o.f1))
 results[name]={macro,foot,modes,falsePerMinute,medians,tracks}
 console.log(name,cuts.join(' '),macro.toFixed(4),...Object.values(foot).map(o=>o.f1.toFixed(4)),falsePerMinute.toFixed(2))
}
save(dest,JSON.stringify({split,code:{...code,score:sha(file('scripts/research/listening/burst-score.mjs'))},selection,results},null,1)+'\n',{flag:'wx'})
