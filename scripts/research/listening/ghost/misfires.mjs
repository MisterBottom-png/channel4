/** Attribution by temporal co-occurrence, not a causal counterfactual. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {pair} from '../metrics.mjs'
import {unseal,sha} from '../inputs.mjs'
export const keys=['empty','match','kick','snare','cymbal','pitched','lateKick','lateSnare','lateCymbal','other']
export function misfires(labels,outputs){
 const n=Array.from({length:3},()=>keys.map(()=>0))
 assert.equal(outputs.length,labels.length)
 for(const [i,t] of labels.entries())for(let j=0;j<3;j++){
    const hyp=outputs[i].filter(r=>r[0]===j).map(r=>r[1])
    const ref=t.truth.filter(r=>r[0]===j).map(r=>r[1]).sort((a,b)=>a-b)
    const matches=new Set(pair(ref,hyp,.05).matches.map(r=>r.j))
    for(let k=0;k<hyp.length;k++){
       const time=hyp[k]
       if(matches.has(k)){n[j][1]++;continue}
       const near=t.actors.filter(a=>Math.abs(a.time-time)<.0500001)
       const recent=t.actors.filter(a=>a.kind<3&&time-a.time>=.05&&time-a.time<.14).sort((a,b)=>a.time-b.time)
       const contact=near.filter(a=>a.kind<3).sort((a,b)=>Math.abs(a.time-time)-Math.abs(b.time-time))
       n[j][!t.truth.length?0:contact.length?2+contact[0].kind:near.length?5:recent.length?6+recent.at(-1).kind:9]++
    }
 }
 return n
}
if(import.meta.main){
 const [root,folder,dest]=process.argv.slice(2)
 const audit=unseal(join(folder,'audit.json'))
 const observed=join(folder,'classified.json'),target=join(root,'features','stress-dev-target.json')
 assert.equal(audit.observed,sha(file(observed)))
 assert.equal(audit.labels,sha(file(target)))
 const labels=unseal(target).labels
 const results={}
 for(const [id,m] of Object.entries(unseal(observed).models)){
    const n=results[id]=misfires(labels,m.events.i8)
    console.log(id,n.map(r=>r.join('/')).join('  '))
 }
 assert.equal(audit.details.length,684)
 if(dest)put(dest,gzipSync(JSON.stringify({keys,results,audit})+'\n',{level:9}),{flag:'wx'})
}
