/** Measure the observed acoustic edge of each drum, including on trials
 * with no percussion, against all three high-rate gesture classes. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {seal,sha,unseal} from './inputs.mjs'
import {pair,pool,report} from './metrics.mjs'
const [path,dest]=process.argv.slice(2)
const input=join(path,'input.json'),labels=join(path,'labels.json')
const obs=unseal(input),ref=unseal(labels)
assert.equal(sha(file(input)),ref.source)
assert.equal(obs.rows.length,ref.rows.length)
const families=['impact','strike','tick']
function metrics(method,mask){
  const each=[[],[],[]],overall=[]
  const trials=[]
  for(const [i,row] of ref.rows.entries()){
    if(!mask(row))continue
    const attacks=row.attacks.filter(([idx])=>idx>=8)
    const pred=obs.rows[i][method]
    const gt=attacks.map(t=>t[1]).sort((a,b)=>a-b)
    const heard=pred.map(x=>x.peak).sort((a,b)=>a-b)
    const u=pair(gt,heard,.05)
    const k=families.map((key,c)=>{
      const v=pair(attacks.filter(x=>x[0]===c+8).map(x=>x[1]),pred.filter(x=>x.kind===key).map(x=>x.peak),.05)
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
for(const key of ['dsp','hits']){
 const all=metrics(key,()=>true),single=metrics(key,t=>t.attacks.length===1),overlap=metrics(key,t=>t.attacks.length>1)
 result[key]={all,single,overlap}
 console.log(key,all.count,...[...all.by,all.identified,all.any,single.identified,overlap.identified].map(v=>v.f1?.toFixed(4)))
}
seal(dest,{input:ref.source,code:sha(file(new URL(import.meta.url))),labels:sha(file(labels)),result})
