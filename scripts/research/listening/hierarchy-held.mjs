/** Blinded structural ablations. Network weights can be run in any order.
 * Only predictions go into the output. No paths, timestamps from labels,
 * track names or part metadata are available here. The selected model and
 * the complete list of controls are frozen separately before evaluation. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {vector,pack,roster} from './edges-input.mjs'
import {encode} from './pack-hierarchy.mjs'
import {input} from './hierarchy-predict.mjs'
import {hierarchy,unpack} from '../../../src/music/structure-net.ts'
import {run} from '../../../src/music/pass.ts'
import {descriptorSteps} from '../../../src/music/form-input.ts'
import {extended} from '../../../src/music/form-context.ts'
import {attach,cycleSteps,CYCLE} from './cycle-context.ts'
import {detailSteps,DETAIL} from '../../../src/music/form-detail.ts'
import {proposals} from '../../../src/music/form-model.ts'
import {recoverBorders} from '../../../src/music/form-peaks.ts'
import {intervalSteps} from '../../../src/music/form-intervals.ts'
import {field,decode} from './cycles-trial.ts'

export function argmax(roles){
 const labels=Buffer.alloc(roles.length/7)
 for(let t=0;t<labels.length;t++){
   let max=-Infinity
   for(let j=0;j<7;j++){
     const v=roles[t*7+j]
     if(v>max){max=v;labels[t]=j}
   }
 }
 return labels.toString('base64')
}
export function binary(r){
 const {p,roles}=r
 return {v:sha(p),r:sha(roles),p:pack(p),arg:argmax(roles)}
}
export function decodeTrial(p,r,x,rate,method,cut,weight){
 if(method==='fixed')return proposals(p,cut)
 if(method==='adaptive')return recoverBorders(p,r,cut)
 if(['period','mixed','recur','role'].includes(method))return decode(field(p,r),method,cut,weight)
 assert.ok(method==='coherent'||method==='analog')
 return run(intervalSteps(p,r,x,rate,cut,weight,method))
}
export function prepare(base,config){
 const {id,expect}=config
 const meta=unseal(join(base,id+'.json'))
 const {reference,packed}=encode(meta)
 const aux=JSON.parse(file('engine/instruments.json')).model
 if(expect)assert.equal(packed.digest,expect)
 const encoder=unpack(packed,aux)
 assert.equal(encoder.simd,true)
 const fp=config.precision?unpack(packed,undefined,reference):null
 return {encoder,fp,meta:{source:sha(file(join(base,id+'.json'))),config:meta.config,epoch:meta.selection.epoch,
   model:packed.digest,params:meta.parameters,size:Buffer.from(packed.data,'base64').length,cut:packed.threshold}}
}
export function packageInputs(x,rate,widths){
 const start=performance.now()
 const {features,extra}=run(descriptorSteps(x,rate,true))
 const core=extended(features,extra)
 const t1=performance.now()
 const d=widths.some(w=>w>=109)?run(detailSteps(x,rate)):null
 const joined=d?input(core,d):null
 const t2=performance.now()
 const timing=widths.includes(136)?input(core,attach(d,run(cycleSteps(x,rate))),DETAIL+CYCLE):null
 return {vectors:{69:core,109:joined,136:timing},ms:[t1-start,t2-t1,performance.now()-t2]}
}
function estimate(entry,data,x,rate){
 const {encoder,fp,spec}=entry
 const start=performance.now()
 const pred=hierarchy(encoder,data)
 const t1=performance.now()
 const {p,roles}=pred
 const ablate={fixed:proposals(p,.75),epoch:proposals(p,encoder.threshold),adaptive:recoverBorders(p,roles,.725)}
 const t2=performance.now()
 const calls=spec.decoders||{}
 for(const [key,[method,t,a]] of Object.entries(calls))
   ablate[key]=decodeTrial(p,roles,x,rate,method,t,a)
 const ms=[t1-start,t2-t1,performance.now()-t2]
 const extra={}
 if(fp){
   for(const [kind,model,format] of [['split',encoder,'split'],['float',fp,'int8']]){
     const t=performance.now()
     const r=hierarchy(model,data,format)
     ms.push(performance.now()-t)
     extra[kind]=binary(r)
     ablate[kind+'Fixed']=proposals(r.p,.75)
     if(calls.chosen)ablate[kind+'Chosen']=decodeTrial(r.p,r.roles,x,rate,...calls.chosen)
   }
 }
 return {pred,ms,ablate,extra}
}
if(import.meta.main){
 const [root,base,group,registry,dest]=process.argv.slice(2)
 const plan=JSON.parse(file(registry))
 const before=join(base,'edges-'+group+'.json')
 const original=join(base,'frozen-'+group+'.json')
 const prior=unseal(before)
 const frozen=unseal(original)
 assert.equal(frozen.activations,sha(file(before)))
 const {records,descriptor,rate,offset}=roster(root,base,group)
 assert.equal(offset,prior.offset);assert.equal(prior.group,group);assert.equal(frozen.group,group)
 assert.equal(prior.rows.length,records.length)
 const entries=plan.models.map(spec=>({spec,...prepare(base,spec)}))
 const widths=entries.map(e=>e.encoder.width)
 const metadata=Object.fromEntries(entries.map(e=>[e.spec.id,e.meta]))
 const rows=[]
 for(const [i,t] of prior.rows.entries()){
   const x=descriptor(records[i])
   const hash=sha(x)
   assert.equal(t.hash,hash);assert.equal(frozen.rows[i].hash,hash)
   const {vectors,ms}=packageInputs(x,rate,widths)
   const sets={...frozen.rows[i].sets}
   const stored={frozen:{p:vector(t.p),roles:vector(t.roles)}}
   const traces={frozen:binary(stored.frozen)}
   for(const [key,args] of Object.entries(plan.control||{}))
     sets[key]=decodeTrial(stored.frozen.p,stored.frozen.roles,x,rate,...args)
   const costs={front:ms,baseline:t.ms}
   for(const e of entries){
     const key=e.spec.id
     const {pred,ms,ablate,extra}=estimate(e,vectors[e.encoder.width],x,rate)
     stored[key]=pred;costs[key]=ms
     traces[key]=binary(pred)
     for(const [k,v] of Object.entries(ablate))sets[key+'/'+k]=v
     for(const [k,v] of Object.entries(extra))traces[key+'/'+k]=v
   }
   for(const [name,recipe] of Object.entries(plan.mixes||{})){
     const merge=slot=>{
       const list=Object.entries(recipe.weights).map(([m,w])=>[stored[m][slot],w])
       const s=list.reduce((a,[,w])=>a+w,0)
       const a=new Float32Array(list[0][0].length)
       for(let j=0;j<a.length;j++){
         let v=0
         for(const [q,w] of list)v+=w*q[j]
         a[j]=v/s
       }
       return a
     }
     const p=merge('p'),roles=merge('roles')
     traces[name]=binary({p,roles})
     for(const [key,args] of Object.entries(recipe.decoders))
       sets[name+'/'+key]=decodeTrial(p,roles,x,rate,...args)
   }
   for(const a of Object.values(sets))assert.ok(a.every((v,j)=>Number.isFinite(v)&&v>0&&v<t.seconds&&(!j||v>a[j-1])))
   rows.push({id:t.id,hash,seconds:t.seconds,sets,traces,costs})
   if(i%20===0)console.log(group,i)
 }
 const code={}
 for(const name of ['scripts/research/listening/hierarchy-held.mjs','scripts/research/listening/hierarchy-predict.mjs',
   'scripts/research/listening/pack-hierarchy.mjs','scripts/research/listening/cycles-trial.ts','src/music/form-detail.ts','src/music/form-pair.ts',
   'scripts/research/listening/cycle-context.ts','engine/instruments.json','src/music/form-context.ts','src/music/form-peaks.ts',
   'src/music/form-input.ts','src/music/form-intervals.ts','src/music/structure-net.ts','src/music/matrix.ts'])code[name]=sha(file(name))
 const lineage={registry:sha(file(registry)),input:sha(file(before)),control:sha(file(original)),metadata,code}
 seal(dest,{group,offset,rate,lineage,rows})
}
