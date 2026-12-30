/** Historical safeguards. Reproduce the archived generator, PCM hash,
 * proposal count and T6 calls on every clip. The sealed T7 worker knows
 * only the mixed samples. Attach all labels in a separate scoring step.
 * Source and target adapters follow transfer6.mjs and judge6.mjs. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,mkdirSync,existsSync} from 'node:fs'
import {sha,seal,unseal} from '../../inputs.mjs'
import {fresh,historical,reader,wire} from '../../ghost/replicas.mjs'
import {groups,interventions} from '../../ghost/evidence.mjs'
import {mixtures} from '../../triple/mixtures.mjs'
import {measures} from '../../triple/effect.mjs'
import {forecast,novel,panels} from '../../triple/transfer6.mjs'
import {interval,confidence} from '../../triple/contrasts6.mjs'
import {comparePanels} from '../legacy.mjs'
import {fingerprint} from '../signal.mjs'
import {check,putData} from '../screen.mjs'
import {locked} from './registration.mjs'
import {isolate} from './isolated.mjs'
const hash=f=>sha(file(f))
const out=(dst,k)=>join(dst,'historical',k+'.json')
async function* diagnostic(input){
 const buf=Buffer.alloc(input.frames*1920*4)
 let i=0,pos=0
 for await(const chunk of process.stdin){
    for(let p=0;p<chunk.length;){
       const n=Math.min(buf.length-pos,chunk.length-p)
       chunk.copy(buf,pos,p,p+n);pos+=n;p+=n
       if(pos===buf.length){
          pos=0
          assert.equal(sha(buf),input.rows[i++].pcm)
          yield {x:Float32Array.from(new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4))}
       }
    }
 }
 assert.equal(pos,0)
 assert.equal(i,540)
}
function group(root,key){
 const prior=join(root,'..','percussion'),quiet=join(root,'..','quiet')
 if(key==='diagnostic'){
    const path=join(root,'..','heldBank','input.json'),input=unseal(path)
    assert.equal(input.rows.length,540)
    return {source:{reference:sha(file(path))},n:540,cases:diagnostic(input)}
 }
 if(key===novel){
    const sample=mixtures(root,key,true)
    assert.equal(sample.n,384)
    return {source:sample.source,n:8*sample.n,cases:sample.cases()}
 }
 const item=reader(quiet,prior,key,true)
 function* run(){for(let i=0;i<item.length;i++)yield item.get(i)}
 return {source:item.digests,n:item.length,cases:run()}
}
function targets(root,p,path){
 const {key,rows,source}=p
 const prev=join(root,'..','percussion')
 if(key==='diagnostic'){
    const f=join(prev,'..','heldBank','labels.json')
    const ref=unseal(f)
    assert.equal(ref.source,source.reference)
    const family=['bass','guitar','piano','synth','strings','singing','speech','other']
    return {truth:hash(f),tags:ref.rows.map((r,i)=>({mode:r.kind,duration:rows[i].duration,
        actors:r.attacks.map(([k,time])=>k>=8?{kind:k-8,time}:{kind:3+k,time,family:family[k]}),
        truth:r.attacks.filter(([k])=>k>=8).map(([k,t])=>[k-8,t])}))}
 }
 if(historical.includes(key)){
    const f=join(prev,key+'-truth.json'),labels=unseal(f)
    assert.equal(labels.proof,hash(join(prev,'blind-output.json')))
    assert.equal(labels.prior,source.reference)
    return {truth:hash(f),tags:labels.labels.map((r,i)=>({...r,duration:rows[i].duration}))}
 }
 assert(key===novel||fresh.includes(key))
 const book=unseal(path+'.targets')
 assert.equal(book.lock,p.lock)
 assert.equal(book.source,hash(path))
 const tags=book.rows.map((r,i)=>{
    const actors=r.actors.map(x=>x.kind===9?{...x,family:x.articulation||'strings'}:x)
    return {...r,actors,duration:rows[i].duration}
 })
 return {truth:hash(path+'.targets'),tags}
}
function baseline(root,k,spec){
   const path=forecast(root,k)
   const doc=unseal(path)
   assert(panels.includes(k))
   assert.equal(doc.key,k)
   assert.equal(doc.lock,spec.t6)
   return {path,doc,digest:hash(path)}
}
async function audit(root,dest,sets){
   assert(sets.length&&new Set(sets).size===sets.length&&sets.every(k=>panels.includes(k)))
   if(sets.includes('diagnostic'))assert.deepEqual(sets,['diagnostic'])
   const {lock,model,spec}=locked()
   mkdirSync(join(dest,'historical'),{recursive:true,mode:0o700})
   await isolate(model,async predict=>{
      for(const key of sets){
         const path=out(dest,key)
         const {doc,digest}=baseline(root,key,spec)
         if(!existsSync(path)){
            const used=process.cpuUsage(),start=performance.now()
            const {n,source,cases}=group(root,key)
            assert.equal(doc.rows.length,n)
            assert.deepEqual(doc.source,source)
            const rows=[]
            for await(const {x} of cases){
               const prior=doc.rows[rows.length]
               assert.equal(sha(x),prior.digest)
               const {n,duration,base,observed,cost}=await predict(x)
               assert.equal(sha(x),prior.digest)
               assert.equal(n,prior.n)
               assert.equal(duration,prior.duration)
               assert.deepEqual(base,prior.outcome.test)
               rows.push({observed,cost})
               if(rows.length%200===0)console.log(key,rows.length)
            }
            assert.equal(n,rows.length)
            assert.equal(locked().lock,lock)
            const cpu=process.cpuUsage(used)
            seal(path,{key,lock,digest,rows,cpu:(cpu.user+cpu.system)/1000,
                 ms:performance.now()-start,peak:process.resourceUsage().maxRSS})
         }
         const contents=unseal(path)
         assert.equal(contents.key,key)
         assert.equal(contents.lock,lock)
         assert.equal(contents.rows.length,doc.rows.length)
         assert.equal(contents.digest,digest)
         console.log('verified T6',key,contents.rows.length)
      }
   })
}
function info(key,tags,calls){
   const {counts,ghost,details}=measures(tags,calls)
   const full={}
   for(const w of [25,50]){
      const {by}=groups(tags,calls,w/1000)
      const coupling=key===wire?interventions(tags,calls,w/1000):undefined
      const kits={}
      if(key===novel)for(const kit of new Set(tags.map(t=>t.kit))){
         const where=tags.flatMap((t,i)=>t.kit===kit?[i]:[])
         const q=measures(where.map(i=>tags[i]),where.map(i=>calls[i])).details[w]
         kits[kit]={body:q.body,triple:q.extra.triple,rows:q.extra.rows}
      }
      const a=details[w]
      full[w]={...a,by,coupling,kits,bass:a.confusion.bass?.wrong[0]??0,triple:a.extra?.triple}
   }
   return {counts,ghost,info:full}
}
function judge(root,dest){
   const {lock,spec}=locked()
   // Require every forecast first, including the 540-case panel.
   const records=panels.map(key=>{
      const original=baseline(root,key,spec)
      const r=unseal(out(dest,key))
      assert.equal(r.lock,lock)
      assert.equal(r.key,key)
      assert.equal(r.digest,original.digest)
      assert.equal(r.rows.length,original.doc.rows.length)
      return {key,...original,r}
   })
   const data={}
   let total=0,labels=0
   for(const {key,path,doc,r} of records){
      const {tags,truth}=targets(root,doc,path)
      assert.equal(tags.length,r.rows.length)
      const a=doc.rows.map(t=>t.outcome.test)
      const b=r.rows.map(t=>t.observed)
      const T6=info(key,tags,a),T7=info(key,tags,b)
      const previous=unseal(join(root,'judge-'+key+'.json'))
      assert.equal(previous.lock,spec.t6)
      assert.equal(previous.truth,truth)
      assert.equal(previous.forecast,r.digest)
      const diff={},comparison={}
      for(const w of [25,50]){
         const left=T6.info[w],right=T7.info[w]
         assert.deepEqual(left.body,previous.models.test.out[w].body)
         assert.deepEqual(left.by,previous.models.test.out[w].by)
         assert.deepEqual(left.extra?.triple,previous.models.test.out[w].extra?.triple)
         const strata=Object.keys(left.kits).map(k=>[left.kits[k].rows,right.kits[k].rows])
         const paired=interval(key,left,right)
         const contrast=strata.length?confidence(strata):null
         diff[w]=comparePanels(a,b,tags,w/1000)
         comparison[w]={paired,contrast}
      }
      data[key]={T6,T7,diff,comparison,n:r.rows.length,forecast:hash(out(dest,key)),truth,
         cpu:r.cpu,ms:r.ms,peak:r.peak,proposals:doc.count}
      total+=r.rows.length
      labels+=T6.info[50].body.total.reference
      console.log(key,...[T6,T7].map(m=>{
          const x=m.info[50].body
          return [x.total.hits,x.total.extra,x.missing.count,x.total.f1].join('/')
      }),diff[50].length)
   }
   assert.equal(total,6684)
   assert.equal(labels,36741)
   const code=check(['fifty/isolated.mjs','fifty/transfer.ts','fifty/historical.mjs','legacy.mjs'])
   putData(join(dest,'history.json.gz'),{fingerprint,lock,total,labels,code,data})
}
if(import.meta.main){
   const [mode,root,dest,...sets]=process.argv.slice(2)
   if(mode==='judge')judge(root,dest)
   else {assert.equal(mode,'audit');await audit(root,dest,sets)}
}
