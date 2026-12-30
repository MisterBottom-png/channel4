/** No labels or signal generators. Evaluate identical observations under
 * each ablation and seal all trajectories before opening ground truth. */
import {join} from 'node:path'
import {readFileSync as file,mkdirSync,writeFileSync as save} from 'node:fs'
import {serialize,deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {streamSteps} from '../../../src/music/streams.ts'
import {prominence} from '../../../src/music/prominence.ts'
import {run} from '../../../src/music/pass.ts'
import {sha,seal,unseal} from './inputs.mjs'
const [input,dest,list='base,greedy,causal,plain,mono,noMotion,noAcceleration,noBridge,noRecovery,native,full']=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const head=unseal(join(input,'index.json'))
const rows=[]
for(const row of head.rows){
 const src=file(join(input,row.id+'.obs'))
 assert.equal(row.hash,sha(src))
 const {field,tone,lead,rival}=deserialize(src)
 const cases={}
 for(const kind of list.split(',')){
   const t=performance.now()
   const lines=kind==='base'?[lead,rival]:run(streamSteps(field,tone,kind==='full'?{}:{[kind]:true}))
   const v=kind==='base'?{lead,role:new Int8Array(tone.length),support:lead.presence}:prominence(lines,lead,rival)
   const results=lines.map(x=>({pitch:x.pitch,confidence:x.confidence??x.presence}))
   cases[kind]={ms:performance.now()-t,lines:results,designation:v.lead.pitch,role:v.role,support:v.support,edits:v.moved?.reduce((s,n)=>s+n,0)??0}
 }
 const raw=serialize({cases})
 save(join(dest,row.id+'.out'),raw,{mode:0o600,flag:'wx'})
 rows.push({...row,digest:sha(raw)})
}
const code={...head.code,...Object.fromEntries(['src/music/streams.ts','src/music/bridges.ts','src/music/prominence.ts','scripts/research/listening/ensemble-predict.mjs'].map(k=>[k,sha(file(k))]))}
seal(join(dest,'index.json'),{...head,rows,code,list})
console.log('sealed',rows.length)
