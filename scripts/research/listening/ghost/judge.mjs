/** Attach references only after sealing. Compare each control hit, not
 * only the reported aggregate. These results never enter model selection.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {unseal,seal,sha} from '../inputs.mjs'
import {held} from './nomination.mjs'
import {reader,stress,dense,wire,fresh} from './replicas.mjs'
import {detectorNames as names} from './replay.ts'
import {both,line} from '../quiet/measures.mjs'
import {paired} from '../percussion/attacks.mjs'
import {groups,interventions} from './evidence.mjs'

const family=['bass','guitar','piano','synth','strings','singing','speech','other']
function align(rows,initial){
 assert.equal(rows.length,initial.length)
 for(const [i,t] of rows.entries()){
   assert.deepEqual(t.outcome.old,initial[i].old)
   assert.deepEqual(t.outcome.reference,initial[i].candidate)
 }
}
function targets(set,panel,root,prior){
 const {rows,source}=panel
 if(set==='diagnostic'){
    const path=join(prior,'..','heldBank','labels.json')
    const ref=unseal(path)
    assert.equal(rows.length,540)
    assert.equal(ref.source,source.reference)
    const previous=unseal(join(prior,'known.json'))
    assert.equal(previous.source,ref.source)
    align(rows,previous.rows)
    const tags=ref.rows.map((r,i)=>({
       mode:r.kind,duration:rows[i].duration,
       actors:r.attacks.map(([k,time])=>k>=8?{kind:k-8,time}:{kind:3+k,time,family:family[k]}),
       truth:r.attacks.filter(([k])=>k>=8).map(([k,t])=>[k-8,t])
    }))
    return {tags,truth:sha(file(path))}
 }
 if(fresh.includes(set)){
    const p=reader(root,prior,set,true)
    assert.deepEqual(p.digests,source)
    let last
    const tags=rows.map(({duration,digest},i)=>{
       const {x,tag}=p.get(i)
       assert.equal(sha(x),digest)
       if((set==='stress-fresh'||set===stress)&&i%2)assert.equal(tag.base,last)
       last=tag.base
       const actors=tag.actors.map(a=>a.kind===9?{...a,family:'strings'}:a)
       return {...tag,actors,duration}
    })
    return {tags,truth:sha(JSON.stringify(tags))}
 }
 const before=join(prior,'blind-output.json')
 const prev=unseal(before)
 const path=join(prior,set+'-truth.json')
 const ref=unseal(path)
 assert.equal(ref.proof,sha(file(before)))
 assert.equal(ref.prior,source.reference)
 assert.equal(prev.inputs[set],source.reference)
 align(rows,prev.observations[set].results)
 const tags=ref.labels.map((r,i)=>({...r,duration:rows[i].duration}))
 return {tags,truth:sha(file(path))}
}
function bin(){return {n:0,correct:0,p:0,mse:0}}
function add(t,x,y){t.n++;t.correct+=y;t.p+=x;t.mse+=(x-y)**2}
export function quality(panel,tags,arr,cuts){
 assert.equal(arr.length,10*panel.count)
 const out={}
 for(const [j,key] of names.entries()){
   const q=cuts[key]
   const values=[0,1,2].map(()=>({bins:Array.from({length:10},bin),accepted:bin(),total:0,near:0}))
   for(const [i,item] of panel.rows.entries()){
      const {truth}=tags[i]
      const times=Array.from({length:item.n},(_,z)=>arr[10*(item.offset+z)]/200)
      for(const [k,t] of truth){
         values[k].total++
         if(times.some(v=>Math.abs(v-t)<=.0500001))values[k].near++
      }
      for(const [h,time] of times.entries())for(let k=0;k<3;k++){
         const y=Number(truth.some(([c,s])=>c===k&&Math.abs(time-s)<.023))
         const x=arr[10*(item.offset+h)+3*j+1+k]/65535
         add(values[k].bins[Math.min(9,Math.floor(x*10))],x,y)
         if(x>=q[k])add(values[k].accepted,x,y)
      }
   }
   for(const a of values){
      const n=a.bins.reduce((s,t)=>s+t.n,0)
      const rate=f=>a.bins.reduce((s,t)=>s+f(t),0)/Math.max(1,n)
      Object.assign(a,{n,brier:rate(t=>t.mse),prevalence:rate(t=>t.correct),ece:rate(t=>Math.abs(t.p-t.correct))})
   }
   out[key]=values
 }
 return out
}
export function score(set,tags,rows){
 const results={}
 for(const key of names){
    const t=both(tags,rows.map(r=>r.outcome[key]))
    results[key]=t
    line(set,key,t)
 }
 // Cluster both halves of a matched interference test as a single unit.
 function cluster(trials){
    if(set===wire)return Array.from({length:trials.length/3},(_,i)=>trials.slice(3*i,3*i+3).flat())
    if(set!=='stress-fresh'&&set!==stress)return trials
    return Array.from({length:trials.length/2},(_,i)=>[...trials[2*i],...trials[2*i+1]])
 }
 const change=paired(cluster(results.next.trial),cluster(results.reference.trial))
 return {results,change}
}
if(import.meta.main){
 const [root,prior,src,dest]=process.argv.slice(2)
 const pred=unseal(src)
 const {lock,runners}=held()
 assert.equal(pred.lock,lock)
 assert.deepEqual(pred.cuts,runners.cuts)
 const panels={}
 for(const [set,p] of Object.entries(pred.panels)){
    const {tags,truth}=targets(set,p,root,prior)
    const raw=file(src+'.'+set+'.u16')
    assert.equal(sha(raw),p.trace)
    const calibration=quality(p,tags,new Uint16Array(raw.buffer,raw.byteOffset,raw.byteLength/2),pred.cuts)
    const q=score(set,tags,p.rows)
    if(set===stress)assert.equal(q.results.old.body.missing.trials,240)
    if(set===dense)assert.equal(q.results.old.body.missing.trials,112)
    if(set==='diagnostic')assert.equal(q.results.old.body.missing.trials,233)
    if(set==='hidden')assert.equal(q.results.reference.body.missing.trials,432)
    const details={}
    for(const name of names){
       const calls=p.rows.map(r=>r.outcome[name])
       const {by,units}=groups(tags,calls)
       const strict=groups(tags,calls,.025).by
       const coupling=set===wire?[interventions(tags,calls),interventions(tags,calls,.025)]:null
       details[name]={by,strict,coupling,units}
    }
    panels[set]={truth,calibration,...q,details}
 }
 seal(dest,{lock,forecasts:sha(file(src)),panels})
}
