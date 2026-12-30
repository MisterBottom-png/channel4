/** Attach references after prediction. Independently validate the
 * optimization counts against the actual game decoder. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {unseal,seal,sha} from '../inputs.mjs'
import {slices,line,paired} from './attacks.mjs'
function bucket(){
 return {n:0,correct:0,p:0,mse:0}
}
function record(v,y,p){v.n++;v.correct+=y;v.p+=p;v.mse+=(y-p)**2}
function assess(v){
 const n=v.reduce((s,x)=>s+x.n,0)
 const avg=f=>v.reduce((s,x)=>s+f(x),0)/Math.max(1,n)
 return {n,prevalence:avg(t=>t.correct),brier:avg(t=>t.mse),ece:avg(t=>Math.abs(t.p-t.correct)),bins:v}
}
function assessCalibration(tags,data,samples,distribution,lock){
 const methods=Object.keys(lock.methods)
 const all=Object.fromEntries(methods.map(n=>[n,Array.from({length:3},()=>({bins:Array.from({length:10},bucket),accepted:bucket()}))]))
 const threshold=methods.map(key=>lock.methods[key].cuts)
 let j=0
 const available=[0,0,0],total=[0,0,0]
 for(const [i,t] of data.rows.entries()){
    const {truth}=tags[i]
    const vector=Array.from({length:t.n},(_,k)=>samples[(data.width+1)*(t.offset+k)]/200)
    for(const [k,a] of truth){
       total[k]++
       if(vector.some(v=>Math.abs(v-a)<=.0500001))available[k]++
    }
    for(const [m,id] of methods.entries())for(const time of vector)for(let k=0;k<3;k++){
       const y=Number(truth.some(([c,s])=>c===k&&Math.abs(time-s)<.023))
       const p=distribution[j++]/65535
       const u=all[id][k]
       record(u.bins[Math.min(9,Math.floor(p*10))],y,p)
       if(p>=threshold[m][k])record(u.accepted,y,p)
    }
 }
 assert.equal(j,distribution.length)
 for(const key of methods)all[key]=all[key].map(b=>({...assess(b.bins),accepted:b.accepted}))
 return {all,total,available,definition:'Proposal level, +/-23ms, ten 0.1-wide bins. Probability stored to nearest 1/65535 after inference. Acceptance before NMS.'}
}
const [root,lockPath,path,dest]=process.argv.slice(2)
const spec=unseal(lockPath),run=unseal(path),methods=Object.keys(spec.methods)
assert.equal(run.lock,sha(file(lockPath)))
const isDev=run.scope==='dev'
if(!isDev)assert.equal(run.lock,sha(file(new URL('./DECISION.json',import.meta.url))))
const scores={}
for(const [set,{results,calibration}] of Object.entries(run.observations)){
   const src=join(root,set+'.json')
   assert.equal(run.inputs[set],sha(file(src)))
   const data=unseal(src),truth=join(root,set+'-truth.json')
   const tags=unseal(truth)
   assert.equal(tags.prior,run.inputs[set])
   assert.equal(tags.proof,isDev?null:sha(file(path)))
   if(isDev)assert.equal(spec.inputs[set][1],sha(file(truth)))
   const trials=tags.labels.map((t,i)=>{
     assert.equal(t.seed,data.rows[i].seed)
     return {...t,duration:data.rows[i].duration}
   })
   const raw=file(join(root,set+'.f32')),p=file(path+'.'+set+'.u16')
   assert.equal(sha(raw),data.digest)
   assert.equal(sha(p),calibration)
   const counts=assessCalibration(trials,data,new Float32Array(raw.buffer,raw.byteOffset,raw.length/4),
         new Uint16Array(p.buffer,p.byteOffset,p.length/2),spec)
   const ranked=slices(trials,results,methods)
   for(const [id,r] of Object.entries(ranked)){
     line(set,id,r)
     if(isDev&&spec.validation[id]){
        const before=spec.validation[id].development.sets[set]
        const row=r.all.body
        const direct=row.per.map((v,k)=>[v.reference,v.detected,v.hits,r.strict.per[k].hits,row.missing.byClass[k]])
        assert.deepEqual(direct,before.counts,id+' '+set+' changed inside the actual game classifier')
     }
   }
   const delta=spec.primary?paired(ranked[spec.primary].all.trial,ranked.old.all.trial):null
   scores[set]={truth:sha(file(truth)),counts,ranked,delta}
}
seal(dest,{registry:run.lock,forecasts:sha(file(path)),script:sha(file(new URL(import.meta.url))),metrics:sha(file(new URL('./attacks.mjs',import.meta.url))),scores})
