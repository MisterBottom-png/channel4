/** Split and rights checks for independently licensed local inputs.
 * No recording information passes from this process into a model. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,realpathSync,statSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import {sha} from './inputs.mjs'
const digest=/^[0-9a-f]{64}$/
const token=/^[A-Za-z0-9_-]{1,48}$/
const fields=['artists','works','recordings','audio']
const check=(x,re)=>assert.ok(typeof x==='string'&&re.test(x),'Invalid pseudonym or digest')
export function manifest(data){
 assert.equal(data.version,1)
 assert.equal(data.localResearchRights,true)
 assert.equal(data.labelRights,true)
 assert.equal(data.trainingHistoryReviewed,true)
 assert.equal(data.origin,'retained-48k')
 assert.ok(Array.isArray(data.rows))
 check(data.cohort,token)
 const seen=new Set(),audio=new Set()
 const excluded=Object.fromEntries(fields.map(k=>{
   const values=data.excluded?.[k]
   assert.ok(Array.isArray(values))
   for(const v of values)check(v,k==='audio'?digest:token)
   return [k,new Set(values)]
 }))
 for(const r of data.rows){
   check(r.id,/^T[0-9]{4,8}$/)
   check(r.audio,digest);check(r.labels,digest)
   assert.ok(!seen.has(r.id)&&!audio.has(r.audio)&&!excluded.audio.has(r.audio),'Repeated or known item')
   seen.add(r.id);audio.add(r.audio)
   for(const f of fields.slice(0,3)){
     assert.ok(Array.isArray(r[f])&&r[f].length)
     for(const id of r[f]){
       check(id,token)
       assert.ok(!excluded[f].has(id),'Known artist, work or transfer')
     }
   }
   assert.ok(['listener','expert','score','control'].includes(r.source))
   assert.ok(typeof r.path==='string'&&/\.(?:mp3|wav|flac|ogg|m4a|opus|aac)$/i.test(r.path))
 }
 return data
}
export function local(root,name,expected){
 const base=realpathSync(root),path=realpathSync(resolve(join(base,name)))
 assert.ok(path.startsWith(base+sep)&&statSync(path).isFile(),'Recording must be in the local corpus')
 assert.equal(sha(file(path)),expected,'Input changed since registration')
 return path
}
// Connected components prevent two takes, writers or collaborators
// crossing a paired resampling unit. Never use these groups for inference.
export function groups(rows){
 const ids=new Map(),link=rows.map((_,i)=>i)
 function find(i){
   while(link[i]!==i){link[i]=link[link[i]];i=link[i]}
   return i
 }
 rows.forEach((r,i)=>{
   for(const f of fields.slice(0,3))for(const id of r[f]){
     const k=f+'|'+id
     if(ids.has(k))link[find(i)]=find(ids.get(k))
     ids.set(k,i)
   }
 })
 return rows.map((_,i)=>find(i))
}
