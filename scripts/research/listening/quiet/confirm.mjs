/** Validate the actual quantized TypeScript model against every development
 * logit and event count. No access to held features. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {pack} from '../percussion/forecast.mjs'
import {events} from '../percussion/attacks.mjs'
import {seal,unseal,sha} from '../inputs.mjs'
import {attachCompact} from './response.ts'
import {FIELDS} from './fields.ts'
const [root,cache,group]=process.argv.slice(2)
const source=join(root,group+'.json')
const test=unseal(source)
for(const [k,d] of Object.entries(test.sources))assert.equal(sha(file(new URL(k,import.meta.url))),d)
function buf(path,d){
 const raw=file(join(cache,path))
 assert.equal(sha(raw),d)
 return new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
}
const list={},results={},audit={}
for(const [id,choice] of Object.entries(test.choices)){
 const m=attachCompact(choice.wire)
 list[id]=m
 assert.equal(m.bytes,choice.n)
 assert.equal(JSON.stringify(choice.wire).length+1,choice.m)
 assert.deepEqual(m.cuts,choice.cuts)
 audit[id]={bytes:m.bytes,json:choice.m,max:0,logits:0,sets:{}}
 // Exercise corrupted, incomplete, untrusted and padded transports.
 for(const data of ['',choice.wire.data.slice(1),choice.wire.data+'AAAA','!'+choice.wire.data.slice(1)])
   assert.throws(()=>attachCompact({...choice.wire,data}))
 assert.throws(()=>attachCompact({...choice.wire,digest:'f'.repeat(64).replace(/^./,'a')}))
}
for(const [name,[before]] of Object.entries(test.inputs)){
 if(name==='calibrate')continue
 const src=join(root,'features',name+'.json'),meta=unseal(src)
 assert.equal(meta.fold,'validation')
 assert.equal(sha(file(src)),before)
 assert.equal(meta.width,FIELDS)
 const z=buf(name+'.f32',meta.digest)
 const hypotheses={}
 for(const [id,m] of Object.entries(list)){
    const r=buf(...test.choices[id].probabilities[name])
    let p=0,j=0,max=0
    const attacks=[]
    for(const row of meta.rows){
       assert.equal(row.offset,p)
       const hits=Array.from({length:row.n},()=>{
          const a=(FIELDS+1)*p++
          return {frame:z[a],values:z.subarray(a+1,a+1+FIELDS)}
       })
       const classified=m.infer(hits,row.duration,v=>{
          for(const a of v)max=Math.max(max,Math.abs(a-r[j++]))
       })
       attacks.push(pack(classified))
    }
    assert.equal(j,r.length)
    assert.equal(p,meta.count)
    assert.ok(max<1e-6,'Numeric mismatch '+id+' '+name+' '+max)
    hypotheses[id]=attacks
    audit[id].max=Math.max(audit[id].max,max)
    audit[id].logits+=j
 }
 results[name]=hypotheses
}
const dest=join(root,group+'-predictions.json')
seal(dest,{source:sha(file(source)),results})
const stored=unseal(dest)
for(const [name,rows] of Object.entries(stored.results)){
 const path=join(root,'features',name+'-target.json')
 const [before,digest]=test.inputs[name]
 assert.equal(sha(file(path)),digest)
 const data=unseal(path),meta=unseal(join(root,'features',name+'.json'))
 assert.equal(data.source,before)
 assert.equal(data.fold,'validation')
 const tags=data.labels.map((t,i)=>({...t,duration:meta.rows[i].duration}))
 for(const [key,pred] of Object.entries(rows)){
    const {body}=events(tags,pred)
    const strict=events(tags,pred,.025).body
    const counts=body.per.map((t,k)=>[t.reference,t.detected,t.hits,strict.per[k].hits,body.missing.byClass[k]])
    assert.deepEqual(counts,test.choices[key].sets[name].counts,key+' '+name)
    audit[key].sets[name]=counts
 }
}
for(const [key,t] of Object.entries(audit))console.log(key,t.bytes,t.json,t.logits,t.max)
seal(join(root,group+'-verified.json'),{observed:sha(file(dest)),source:sha(file(source)),audit,script:sha(file(new URL(import.meta.url)))})
