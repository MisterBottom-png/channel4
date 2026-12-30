/** Measure the deployed TypeScript kernels from deployment inputs.
 * No annotations. Compare padding, quantization and scalar/SIMD paths.
 * A validation-only MSE check uses separate PyTorch forward results. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {vector,pack,roster} from './edges-input.mjs'
import {encode} from './pack-hierarchy.mjs'
import {hierarchy,unpack} from '../../../src/music/structure-net.ts'
import {run} from '../../../src/music/pass.ts'
import {descriptorSteps} from '../../../src/music/form-input.ts'
import {extended} from '../../../src/music/form-context.ts'
import {attach,cycleSteps,CYCLE} from './cycle-context.ts'
import {detailSteps,DETAIL} from './detail.ts'
import {proposals} from '../../../src/music/form-model.ts'
import {recoverBorders} from '../../../src/music/form-peaks.ts'

export function input(f,d,w=DETAIL){
 if(!d)return f
 const n=d.length/w
 assert.equal(f.length,n*69)
 const a=new Float32Array(f.length+d.length)
 for(let i=0;i<n;i++){
   a.set(f.subarray(69*i,69*i+69),(w+69)*i)
   a.set(d.subarray(w*i,w*i+w),(w+69)*i+69)
 }
 return a
}
function drift(expected,actual,stats){
 let maximum=0,total=0
 for(let j=0;j<actual.length;j++){
    const d=Math.abs(expected[j]-actual[j])
    maximum=Math.max(maximum,d)
    total+=d
 }
 stats.n+=actual.length
 stats.worst=Math.max(stats.worst,maximum)
 stats.total+=total
 return maximum
}
const make=()=>({worst:0,total:0,n:0})
if(import.meta.main){
 const [root,base,src,dest,id,check='none']=process.argv.slice(2)
 const {group,rows,offset}=unseal(src)
 const py=check!=='none'?unseal(check):undefined
 const meta=unseal(join(base,id+'.json'))
 const {reference,packed}=encode(meta)
 const hasDetail=packed.width>=109,cycles=packed.width===136
 const source=sha(file(join(base,id+'.json')))
 if(py){
   assert.equal(py.model,source);assert.equal(group,'dev')
 }
 const simd=JSON.parse(file('engine/instruments.json')).model
 const fast=unpack(packed,simd),slow=unpack(packed),fp=unpack(packed,undefined,reference)
 assert.equal(fast.simd,true);assert.equal(slow.simd,false)
 const change={float:make(),full:make(),split:make(),role:make()}
 const saved=[]
 const {records,descriptor,rate}=roster(root,base,group)
 const referenceDetail=group==='dev'&&hasDetail?unseal(join(base,cycles?'timing':'detail','dev.json')):null
 for(const [i,row] of rows.entries()){
   const hash=row.hash
   const raw=descriptor(records[i])
   assert.equal(sha(raw),hash)
   const start=performance.now()
   const {features,extra}=run(descriptorSteps(raw,rate,true))
   const t1=performance.now()
   let d=hasDetail?run(detailSteps(raw,rate)):null
   if(cycles)d=attach(d,run(cycleSteps(raw,rate)))
   const a=input(extended(features,extra),d,cycles?DETAIL+CYCLE:DETAIL)
   const t2=performance.now()
   const est=hierarchy(fast,a)
   const t3=performance.now()
   const {p,roles}=est
   if(referenceDetail)assert.equal(sha(d),referenceDetail.hashes[hash])
   if(i<3){
     assert.deepEqual(est,hierarchy(slow,a,'int8',121))
     assert.deepEqual(est,hierarchy(fast,a,'int8',256))
   }
   const sets={
     fixed:proposals(p,packed.threshold),
     baselineCut:proposals(p,.75),
     adaptive:est.borders,
     adaptiveCut:recoverBorders(p,roles,.725)
   }
   const ms=[t1-start,t2-t1,t3-t2]
   if(py){
     const [q,r]=py.rows[hash].map(vector)
     if(i<5){
       const x=hierarchy(fp,a)
       assert.ok(drift(q,x.p,change.float)<.00015)
       assert.ok(drift(r,x.roles,change.float)<.00015)
     }
     drift(q,p,change.full)
     drift(r,roles,change.role)
     const t4=performance.now()
     const split=hierarchy(fast,a,'split')
     ms.push(performance.now()-t4)
     if(i===0)assert.deepEqual(split,hierarchy(slow,a,'split',61))
     drift(q,split.p,change.split)
     sets.float=proposals(q,packed.threshold)
     sets.floatAdaptive=recoverBorders(q,r,packed.threshold)
     sets.split=proposals(split.p,packed.threshold)
     sets.splitAdaptive=split.borders
   }
   saved.push({id:row.id,hash,seconds:row.seconds,p:pack(p),roles:pack(roles),sets,ms})
   if(i%30===0)console.log(group,id,i)
 }
 for(const v of Object.values(change))if(v.n)v.mae=v.total/v.n
 const code={}
 for(const path of ['scripts/research/listening/hierarchy-predict.mjs','scripts/research/listening/pack-hierarchy.mjs',
   'scripts/research/listening/detail.ts','scripts/research/listening/cycle-context.ts','src/music/form-input.ts','src/music/matrix.ts','src/music/structure-net.ts',
   'src/music/form-peaks.ts','src/music/form-context.ts','engine/instruments.json'])code[path]=sha(file(path))
 console.log(id,packed.threshold,change)
 seal(dest,{code,source,model:packed.digest,base:sha(file(src)),width:packed.width,group,offset,change,
    config:meta.config,selection:meta.selection,parameters:meta.parameters,size:Buffer.from(packed.data,'base64').length,rows:saved})
}
