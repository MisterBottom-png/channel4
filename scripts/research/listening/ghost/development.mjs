/** Attach the same labels to every sealed development stream. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {seal,sha,unseal} from '../inputs.mjs'
import {paired} from '../percussion/attacks.mjs'
import {both} from '../quiet/measures.mjs'
import {groups,interventions} from './evidence.mjs'
import {lookup} from './confirm.mjs'

const [root,id,previous,...forecasts]=process.argv.slice(2)
const records={},predictions={}
function get(name){
 const path=join(root,name+'.json')
 const o=unseal(path)
 records[name]=sha(file(path))
 return o
}
const base=get(previous)
Object.assign(predictions,base.events)
for(const name of forecasts){
 const p=get(name+'-predictions')
 const result=get(name+'-verified')
 assert.equal(result.observed,records[name+'-predictions'])
 for(const [key,v] of Object.entries(p.observed)){
   assert.equal(result.results[key].flips,0)
   if(predictions[key])assert.deepEqual(predictions[key],v.events)
   else predictions[key]=v.events
 }
}
const tables={}
for(const [panel,meta] of Object.entries(base.rows)){
 const path=lookup(root,panel),labels=unseal(path+'-target.json')
 assert.equal(sha(file(path+'.json')),meta.source)
 assert.equal(labels.source,meta.source)
 const take=unseal(path+'.json')
 const tags=labels.labels.map((t,i)=>({...t,duration:take.rows[i].duration}))
 const aggregate={}
 const events=[]
 const cluster=r=>{
    const span={'wire-dev':3,'stress-dev':2,'contrast-dev':2}[panel]??1
    assert.equal(r.length%span,0)
    return span===1?r:Array.from({length:r.length/span},(_,i)=>r.slice(i*span,(i+1)*span).flat())
 }
 for(const [name,y] of Object.entries(predictions)){
    const c=y[panel]
    const {trial,...r}=both(tags,c)
    const {by}=groups(tags,c)
    const strict=groups(tags,c,.025).by
    if(name==='reference')events.push(...cluster(trial))
    const delta=events.length&&name!=='reference'?paired(cluster(trial),events,2000):null
    const wire=panel==='wire-dev'?[interventions(tags,c),interventions(tags,c,.025)]:null
    if(wire){
       const g=wire[0].all
       assert.equal(g.direct,707)
       assert.equal(g.soft+g.scaled,by.all.found)
       console.log(name,g.soft,g.scaled,g.wrong,g.softOnly,g.scaledOnly,g.softClean,g.scaledClean)
    }
    aggregate[name]={...r,by,strictGroups:strict,delta,wire}
 }
 tables[panel]={target:sha(file(path+'-target.json')),aggregate}
}
const sums=a=>a.reduce((s,t)=>s+t,0)
for(const [name,hits,empty,extra] of [['reference',8,135,173],['preview',19,36,270]]){
   const b=tables['stress-dev'].aggregate[name].by.all
   assert.deepEqual([b.weak,b.found,sums(b.empty),sums(b.active)],[684,hits,empty,extra])
}
const scripts=['development.mjs','evidence.mjs','../quiet/measures.mjs','../percussion/attacks.mjs','../metrics.mjs']
const code=Object.fromEntries(scripts.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
seal(join(root,id+'.json'),{code,records,tables})
