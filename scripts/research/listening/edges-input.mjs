/** Blind pass over licensed numeric features only. No target access.
 * The decoder may be ablated without evaluating the network again. */
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal,bytes} from './inputs.mjs'
import {descriptorSteps} from '../../../src/music/form-input.ts'
import {predict,extended,unpackForm} from '../../../src/music/form-context.ts'
import {run} from '../../../src/music/pass.ts'

export const pack=a=>a?Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64'):null
export function vector(s){
 if(!s)return
 const b=Buffer.from(s,'base64')
 return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
}
export function roster(root,folds,group){
 assert.ok(['dev','test','jazz','train'].includes(group))
 const jazz=group==='jazz',rate=44100/2048,offset=jazz?8192/44100:0
 const records=jazz?ls(join(root,'jaah','features')).filter(s=>s.endsWith('.csv.gz')).sort().map((name,i)=>({name,id:'J'+(i+1)})):
   unseal(join(folds,group+'.json'))
 function descriptor(r){
  if(!jazz){
   const a=new Float32Array(bytes(join(root,'structure/compact',r.hash+'.f32')))
   assert.equal(sha(a),r.hash)
   return a
  }
  const matrix=gunzipSync(file(join(root,'jaah','features',r.name))).toString().trim().split(/\r?\n/)
  const a=new Float32Array(matrix.length*12)
  matrix.forEach((v,i)=>a.set(v.split(',').slice(1).map(Number),i*12))
  return a
 }
 return {records,descriptor,rate,offset}
}
if(import.meta.main){
 const [root,folds,group,dest,spec='engine/structure.json']=process.argv.slice(2)
 const {records,descriptor,rate,offset}=roster(root,folds,group)
 const model=unpackForm(JSON.parse(file(spec)))
 const rows=[]
 for(const [i,r] of records.entries()){
   const x=descriptor(r)
   const start=performance.now()
   const {features,extra}=run(descriptorSteps(x,rate,true))
   const inputs=extended(features,extra)
   if(['dev','train'].includes(group)){
     assert.equal(sha(features),sha(file(join(root,'structure/eval/signals',r.hash+'.f32'))))
     assert.equal(sha(extra),sha(file(join(folds,'direction',r.hash+'.f32'))))
   }
   const t=performance.now()
   const {p,roles,borders}=predict(model,inputs)
   rows.push({id:r.id,hash:sha(x),seconds:x.length/(12*rate),p:pack(p),roles:pack(roles),borders,
      ms:[t-start,performance.now()-t]})
   if(i%30===0)console.log(group,i)
 }
 const code={}
 for(const path of ['scripts/research/listening/edges-input.mjs','src/music/form-input.ts','src/music/form-context.ts',
   'src/music/form-model.ts','src/music/integrity.ts'])code[path]=sha(file(path))
 seal(dest,{group,rate,offset,code,model:sha(file(spec)),threshold:model.threshold,rows})
}
