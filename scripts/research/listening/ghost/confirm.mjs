/** Compare every class score, then seal TypeScript events before reading
 * labels. All 10 nonblind development panels retain their original clocks. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {seal,sha,unseal} from '../inputs.mjs'
import {pair} from '../metrics.mjs'
import {PATCH} from './patch.ts'
import {attach} from './duet.ts'
import {pack} from '../percussion/forecast.mjs'
const ids=['first-validation','broad-validation','select','density-check','noise-validation','strings-dev',
          'stress-dev','calibrate','contrast-dev','wire-dev']
const sources=['binary.ts','context.ts','evidence.ts','patch.ts','residual.ts','temporal.ts','model.ts','duet.ts','horizon.ts','prefix5.ts','renewal.ts','confirm.mjs',
               '../quiet/fields.ts','../metrics.mjs','../percussion/forecast.mjs','../../../../src/music/transients.ts']
const current=()=>Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
function binary(path,digest,Type){
 const bytes=file(path)
 assert.equal(sha(bytes),digest)
 return new Type(bytes.buffer,bytes.byteOffset,bytes.byteLength/Type.BYTES_PER_ELEMENT)
}
export function lookup(root,key){
 assert(ids.includes(key))
 return key==='wire-dev'?join(root,key):join(root,'..','quiet','features',key)
}
export function inputs(root,dest,key){
 const path=lookup(root,key)+'.json',p=join(root,key+'-patch.json')
 const m=unseal(path),features=unseal(p),source=sha(file(path))
 assert.equal(source,features.source)
 assert.equal(m.name,key);assert.equal(m.fold,'validation');assert.equal(m.width,361)
 assert.equal(features.name,key);assert.equal(features.width,PATCH)
 const f=binary(join(dest,key==='wire-dev'?'.':'..',key+'.f32'),m.digest,Float32Array)
 const z=binary(join(dest,key+'.patch'),features.digest,Float32Array)
 assert.equal(f.length,362*m.count);assert.equal(z.length,PATCH*m.count)
 return {source,patch:sha(file(p)),count:m.count,rows:m.rows,
   *cases(){
      for(const row of m.rows){
         const list=Array.from({length:row.n},(_,i)=>{
            const pos=362*(row.offset+i)
            return {frame:f[pos],values:f.subarray(pos+1,pos+362)}
         })
         function read(){
            let i=0
            return {write(frame,tmp){
               assert.equal(frame,list[i].frame)
               const pos=PATCH*(row.offset+i++)
               tmp.set(z.subarray(pos,pos+PATCH))
            }}
         }
         yield {list,read,row}
      }
   }}
}

function sealed(root,dest,id){
 const table=join(root,id+'.json'),target=join(root,id+'-expected.json')
 const catalog=unseal(table).choices,ref=unseal(target)
 const code=current()
 assert.equal(sha(file(table)),ref.table)
 const models=Object.entries(catalog).map(([name,q],i)=>{
    const saved=JSON.stringify(q.wire)+'\n'
    assert.equal(Buffer.byteLength(saved),q.bytes)
    assert.equal(sha(Buffer.from(saved)),q.digest)
    assert.ok(q.bytes<=10000)
    const m=attach(JSON.parse(saved))
    assert.equal(m.bytes,q.binary)
    assert.deepEqual(m.cuts,q.table.selected)
    const record=ref.models[name]
    const p=binary(join(dest,id+'-'+i+'.expect'),record.payload,Float64Array)
    const test=JSON.parse(saved)
    test.data=test.data.slice(0,20)+(test.data[20]==='A'?'B':'A')+test.data.slice(21)
    assert.throws(()=>attach(test))
    return {name,m,record,p,total:0,max:0,flips:0,events:{}}
 })
 const rows={}
 for(const key of ids){
    const b=inputs(root,dest,key)
    rows[key]={source:b.source,patch:b.patch,count:b.count}
    for(const t of models){
       const g=t.record.groups[key]
       assert.equal(g.source,b.source);assert.equal(g.patch,b.patch);assert.equal(g.n,b.count)
       const end=t.total+3*b.count
       assert.equal(sha(t.p.subarray(t.total,end)),g.digest)
       const batch=[]
       for(const {list,read,row} of b.cases()){
          const got=t.m.infer(list,row.duration,read,s=>{
             for(let k=0;k<3;k++){
                const v=t.p[t.total++]
                t.max=Math.max(t.max,Math.abs(s[k]-v))
                if((s[k]>=t.m.cuts[k])!==(v>=t.m.cuts[k]))t.flips++
             }
          })
          batch.push(pack(got))
       }
       assert.equal(end,t.total)
       t.events[key]=batch
    }
    console.log(key,b.count,'max',Math.max(...models.map(t=>t.max)),'flips',models.reduce((s,t)=>s+t.flips,0))
 }
 const observed={}
 for(const {name,p,events,total,max,flips} of models){
    assert.equal(total,p.length)
    observed[name]={events,total,max,flips}
 }
 assert.deepEqual(code,current())
 seal(join(root,id+'-predictions.json'),{table:ref.table,expected:sha(file(target)),code,observed,rows})
}
function summarize(tags,events){
 const counts=[],ghost=[0,0,0]
 for(let k=0;k<3;k++){
    const c=[0,0,0,0,0]
    for(const [i,t] of tags.entries()){
       const cues=t.truth.filter(g=>g[0]===k).map(g=>g[1]).sort((a,b)=>a-b)
       const calls=events[i].filter(g=>g[0]===k).map(g=>g[1])
       const m=pair(cues,calls,.05).matches
       c[0]+=cues.length;c[1]+=calls.length;c[2]+=m.length
       c[3]+=pair(cues,calls,.025).matches.length
       if(!t.truth.length)c[4]+=calls.length
       if(k===1)for(const e of m){
          if(t.actors?.some(q=>q.kind===1&&q.time===e.reference&&q.weak)){
              ghost[['soft','scaled'].indexOf(t.intervention)+1]++
          }
       }
    }
    counts.push(c)
 }
 return {counts,ghost}
}
function verify(root,id){
 const p=join(root,id+'-predictions.json'),c=join(root,id+'.json')
 const out=unseal(p),models=unseal(c).choices
 assert.equal(out.table,sha(file(c)));assert.deepEqual(current(),out.code)
 const result={}
 for(const [name,t] of Object.entries(out.observed)){
    const row=models[name].table
    const rec={max:t.max,scores:t.total,flips:t.flips,sets:{}}
    console.log(name,t.total,t.max,t.flips,'changes')
    assert.ok(t.max<2e-6&&t.flips===0)
    for(const key of ids){
       const labels=unseal(lookup(root,key)+'-target.json')
       assert.equal(labels.source,out.rows[key].source)
       const r=summarize(labels.labels,t.events[key])
       assert.deepEqual(r.counts,row.sets[key].counts)
       if(key==='stress-dev')assert.equal(row.ghost,r.ghost[0])
       if(key==='wire-dev')assert.equal(row.wire,r.ghost[1]+r.ghost[2])
       rec.sets[key]={...r,target:sha(file(lookup(root,key)+'-target.json'))}
    }
    result[name]=rec
 }
 seal(join(root,id+'-verified.json'),{observed:sha(file(p)),source:out.table,code:out.code,results:result})
}
if(import.meta.main){
 const [root,dest,id]=process.argv.slice(2)
 sealed(root,dest,id)
 verify(root,id)
}
