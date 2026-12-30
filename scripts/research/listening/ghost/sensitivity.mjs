/** Confirm the 27 independent perturbations using the actual TypeScript
 * probabilities, unchanged family NMS, full matching and current clocks. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {seal,sha,unseal} from '../inputs.mjs'
import {gates} from './nomination.mjs'
import {attach} from './duet.ts'
import {inputs,lookup} from './confirm.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {pack} from '../percussion/forecast.mjs'
import {pair} from '../metrics.mjs'

const [root,cache,run,key,name]=process.argv.slice(2)
const get=k=>unseal(join(root,run+k+'.json'))
const verification=get('-verified')
const table=get(''),record=table.choices[key]
const model=attach(record.wire)
const anchors=verification.results[key].sets
const cases=Object.keys(anchors)
const response={}
const and=[-1,0,1]
const cut=and.map(i=>model.cuts.map(v=>Math.fround((Math.round(100*v)+i)/100)))
assert.deepEqual(cut[1],model.cuts)
for(const panel of cases){
    const b=inputs(root,cache,panel)
    const calls=[[],[],[]]
    for(const {list,row,read} of b.cases()){
       const v=[]
       const old=model.infer(list,row.duration,read,s=>v.push([...s]))
       assert.equal(list.length,v.length)
       for(let j=0;j<3;j++){
          let at=0
          const changed=classify(list,row.duration,()=>v[at++],cut[j])
          assert.equal(at,v.length)
          if(j===1)assert.deepEqual(old,changed)
          calls[j].push(pack(changed))
       }
    }
    response[panel]=calls
}
const source=join(root,name+'-outputs.json')
seal(source,{run,key,wire:record.digest,cut,response})
const captured=unseal(source)
const parts={}
for(const panel of cases){
   const path=lookup(root,panel)+'-target.json'
   const labels=unseal(path).labels
   assert.equal(anchors[panel].target,sha(file(path)))
   parts[panel]=captured.response[panel].map(calls=>{
      const counts=[],ghost=[0,0,0]
      for(let k=0;k<3;k++){
          const c=[0,0,0,0,0]
          for(const [i,t] of labels.entries()){
              const truth=t.truth.filter(u=>u[0]===k).map(e=>e[1]).sort((a,b)=>a-b)
              const y=calls[i].filter(u=>u[0]===k).map(e=>e[1])
              const hits=pair(truth,y,.05).matches
              c[0]+=truth.length;c[1]+=y.length;c[2]+=hits.length
              c[3]+=pair(truth,y,.025).matches.length
              if(!t.truth.length)c[4]+=y.length
              if(k===1)for(const h of hits)if(t.actors?.some(a=>a.kind===1&&a.time===h.reference&&a.weak)){
                 ghost[['soft','scaled'].indexOf(t.intervention)+1]++
              }
          }
          counts.push(c)
      }
      return {counts,ghost}
   })
   assert.deepEqual(parts[panel][1].counts,anchors[panel].counts)
   assert.deepEqual(parts[panel][1].ghost,anchors[panel].ghost)
}
const trials=[]
for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++){
   const ix=[i,j,k]
   const sets=Object.fromEntries(cases.map(p=>{
      const r=parts[p]
      return [p,{counts:ix.map((z,d)=>r[z].counts[d]),ghost:r[j].ghost}]
   }))
   trials.push({change:ix.map(t=>t-1),...gates(sets)})
}
const robust=trials.filter(t=>t.pass).length
if(record.table.robust!=null)assert.equal(robust,record.table.robust)
assert.ok(trials[13].pass)
console.log(key,robust,'/ 27',trials[13].ghost)
seal(join(root,name+'.json'),{source:sha(file(source)),code:sha(file(new URL(import.meta.url))),parts,trials,robust})
