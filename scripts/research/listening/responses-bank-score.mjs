/** Same attack convention as preset-attacks. Includes negative trials. */
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {seal,sha,unseal} from './inputs.mjs'
import {pair,pool,report} from './metrics.mjs'
import {kinds} from './bursts.mjs'
const [path,labels,dest]=process.argv.slice(2)
const obs=unseal(path),ref=unseal(labels)
assert.equal(obs.source,ref.source)
assert.equal(obs.rows.length,ref.rows.length)
function metrics(method,mask,tol=.05){
  const each=[[],[],[]],overall=[]
  const trials=[]
  for(const [i,row] of ref.rows.entries()){
    if(!mask(row))continue
    const attacks=row.attacks.filter(([idx])=>idx>=8)
    const pred=obs.rows[i][method]
    const gt=attacks.map(t=>t[1]).sort((a,b)=>a-b)
    const heard=pred.map(x=>x[1]).sort((a,b)=>a-b)
    const u=pair(gt,heard,tol)
    const k=kinds.map((key,c)=>{
      const v=pair(attacks.filter(x=>x[0]===c+8).map(x=>x[1]),pred.filter(x=>x[0]===key).map(x=>x[1]),tol)
      each[c].push(v)
      return [v.reference,v.detected,v.matches.length]
    })
    overall.push(u)
    trials.push({i,kind:row.kind,by:k,any:[u.reference,u.detected,u.matches.length]})
  }
  return {count:trials.length,by:each.map(rows=>report(pool(rows))),identified:report(pool(each.flat())),
   any:report(pool(overall)),trials}
}
const result={}
for(const key of Object.keys(obs.rows[0])){
 const all=metrics(key,()=>true),single=metrics(key,t=>t.attacks.length===1),overlap=metrics(key,t=>t.attacks.length>1)
 const negative=metrics(key,t=>t.attacks.every(([i])=>i<8))
 const strict=metrics(key,()=>true,.025)
 result[key]={all,single,overlap,strict,negative}
 console.log(key,all.count,...[...all.by,all.identified,all.any,single.identified,overlap.identified,strict.identified].map(v=>v.f1?.toFixed(4)),
  negative.any.detected,'in',negative.count,'silent trials for drums')
}
seal(dest,{input:sha(file(path)),code:sha(file(new URL(import.meta.url))),labels:sha(file(labels)),result})
