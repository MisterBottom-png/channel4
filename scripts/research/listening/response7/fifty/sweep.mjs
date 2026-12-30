/** Validate calibrated JS networks against the complete development
 * logit matrix, then rematch all changes using the original JS scorer.
 * No generated truth or cross-render state is supplied to inference.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,unseal} from '../../inputs.mjs'
import {pack} from '../../percussion/forecast.mjs'
import {development,batch} from '../../triple/feed.mjs'
import {annotated} from '../../triple/prior-dev.mjs'
import {criteria,perturb,terse} from '../../triple/validation6.mjs'
import {measures} from '../../triple/effect.mjs'
import {t6,fingerprint} from '../signal.mjs'
import {reference,cuts} from '../development.mjs'
import {check,putData,readData} from '../screen.mjs'
import {comparePanels} from '../legacy.mjs'
import {decode} from './decoder.ts'
import {archive} from './observation.ts'
import {edits,eligible,logits} from './actions.ts'
import {edited} from './runtime.ts'

export const files=['fifty/decoder.ts','fifty/observation.ts','fifty/actions.ts','fifty/runtime.ts',
     'paired.ts','rival.ts','matched.ts','fifty/sweep.mjs']
export function models(dir){
   const index=unseal(join(dir,'index.json'))
   assert.equal(index.baseline,fingerprint)
   return Object.entries(index.models).map(([name,row])=>{
      const path=join(dir,name+'.json'),model=unseal(path),d=decode(model)
      const meta=unseal(join(dir,name+'-meta.json'))
      assert.equal(meta.baseline,fingerprint)
      assert.equal(meta.digest,sha(file(path)))
      for(const [k,v] of Object.entries(row))assert.deepEqual(meta[k],v)
      assert.equal(meta.bytes,d.size)
      assert.equal(meta.packed,d.bytes)
      assert.equal(meta.mode,d.wave)
      const keys=Array.from(new Set(meta.operations.map(v=>v.digest))).sort()
      return {name,d,meta,identity:keys.join('-')}
   })
}
function values(path,ref,Type){
   const raw=file(path)
   assert.equal(sha(raw),ref)
   return new Type(raw.buffer,raw.byteOffset,raw.byteLength/Type.BYTES_PER_ELEMENT)
}
export function priors(folder,bank){
   const dir=join(folder,'development')
   const source=unseal(join(dir,'labels.json'))
   assert.deepEqual(source.order,development)
   assert.equal(source.baseline,fingerprint)
   const by={}
   for(const {meta} of bank)for(const item of meta.operations){
      if(by[item.head])continue
      const info=unseal(join(dir,item.head+'.json'))
      assert.equal(info.net,item.digest)
      assert.deepEqual(info.inputs,source.inputs)
      assert.equal(info.baseline,fingerprint)
      assert.equal(info.path,item.path)
      const raw=values(join(dir,item.head+'.f64'),info.file,Float64Array)
      assert.equal(raw.length,188607*info.width)
      by[item.head]={raw,n:info.width}
   }
   return by
}
export function summarize(v,control){
   const rows=perturb(v.shift,control)
   v.safe=rows.map(t=>({shift:t.shift,safe:t.pass27,tough:t.passStrict,bass:t.bass}))
   v.gates=criteria(v.shift[1],control)
   delete v.change
}
export function merge(r,updates,variants,tags,key){
   const memo=new Map()
   const compact=({body,confusion,recalls,extra})=>({body:{total:body.total,per:body.per,missing:body.missing,
         seconds:body.seconds},bass:confusion.bass?.wrong[0]??0,recalls,triple:extra?.triple})
   for(const [name,list] of Object.entries(updates)){
      const v=variants[name]
      for(const j of [1,0,2]){
         const a=r.rows.map(rec=>rec.events[j])
         const b=a.slice()
         for(const z of list)b[z.i]=z.calls[j]
         const signature=[j,JSON.stringify(list.map(q=>[q.i,q.calls[j]]))].join(':')
         if(!memo.has(signature))memo.set(signature,measures(tags,b))
         const z=memo.get(signature)
         v.shift[j][key]=terse(z)
         const movement=Object.fromEntries([.025,.05].map(d=>[d*1000,comparePanels(a,b,tags,d)]))
         for(const sub of Object.values(movement))for(const row of sub)for(const t of row.delta){
            v.sensitivity[j].violations+=t.lost+t.introduced
            v.sensitivity[j].moved+=t.moved
         }
         if(j!==1)continue
         v.diff[key]=movement
         v.sets[key]={counts:z.counts,ghost:z.ghost,info:{25:compact(z.details[25]),50:compact(z.details[50])}}
      }
   }
}
export function verified(root,out){
   const ref=readData(join(out,'legacy-summary.json.gz'))
   const preflight=unseal(join(out,'base-dev.json'))
   assert.equal(preflight.fingerprint,fingerprint)
   assert.equal(ref.fingerprint,fingerprint)
   assert.deepEqual(ref.code,check(['legacy.mjs','development.mjs']))
   const {events}=reference(root)
   for(const key of development)assert.equal(preflight.rows.find(q=>q.panel===key).scoreHash,events.sets[key].scores)
   return {baseline:ref.variants.T6,events}
}
export const start=baseline=>({...structuredClone(baseline),
    sensitivity:cuts.map(()=>({violations:0,moved:0})),maximum:0,logits:0})
export function evaluation(root,cache,out,folder,tag,stem){
   const bank=models(join(folder,tag))
   const matrix=priors(folder,bank)
   const {baseline,events}=verified(root,out)
   const codeNow=()=>check(['legacy.mjs','development.mjs',...files])
   const code=codeNow()
   const variants={T6:baseline},cost={},registry={}
   const columns=[...new Set(bank.flatMap(t=>t.d.columns))]
   for(const {name,meta,d} of bank){
      assert(!d.wave)
      const v=variants[name]=start(baseline)
      registry[name]={bytes:d.size,packed:d.bytes,macs:d.macs,params:d.params,ncols:d.columns.length,
        digest:meta.digest}
      v.changed=0
   }
   let begin=0
   for(const key of development){
      const clock=performance.now(),used=process.cpuUsage()
      let work=0,i=0
      const r=events.sets[key]
      const b=batch(root,cache,key)
      const meta=unseal(join(root,key+'-low.json'))
      const low=values(join(cache,key+'.low'),meta.digest,Float32Array)
      const full=new Float64Array(3*b.count)
      assert.equal(meta.source,b.source)
      assert.equal(meta.width,64)
      const updates={}
      for(const {list,read,row} of b.cases()){
         let pos=row.offset
         const part=(frame,v,at)=>{
            assert.equal(frame,list[pos-row.offset].frame)
            v.set(low.subarray(pos*64,++pos*64),at)
         }
         const a=archive(t6,columns,list,row.duration,read,part)
         assert.equal(pos,row.offset+row.n)
         full.set(a.signal.scores,3*row.offset)
         assert.deepEqual(pack(a.hits),r.rows[i].events[1])
         for(const j of [0,2])assert.deepEqual(pack(edited(a,[],cuts[j])),r.rows[i].events[j])
         const t=performance.now()
         const slots=eligible(a.signal),seen=new Map()
         for(const {name,d,meta,identity} of bank){
            const entry=variants[name]
            if(!seen.has(identity))seen.set(identity,logits(d,a,true,slots))
            const z=seen.get(identity)
            for(const k of meta.active){
               const file=matrix[meta.operations.find(q=>q.k===k).head]
               for(let p=0;p<list.length;p++){
                  const v=file.raw[(begin+row.offset+p)*file.n+(file.n===1?0:k)]
                  const err=Math.abs(v-z[p*3+k])
                  entry.maximum=Math.max(entry.maximum,err)
                  entry.logits++
                  if(!(err<1e-8))throw Error([name,key,row.offset+p,k,err,v,z[p*3+k]].join('/'))
               }
            }
            const list1=edits(d,a.signal,z,[],slots)
            if(!list1.length)continue
            const filtered=logits(d,a,false,slots)
            assert.deepEqual(edits(d,a.signal,filtered,[],slots),list1)
            const calls=cuts.map(c=>pack(edited(a,list1,c)))
            if(JSON.stringify(calls)!==JSON.stringify(r.rows[i].events)){
               ;(updates[name]??=[]).push({i,calls})
               entry.changed++
            }
         }
         work+=performance.now()-t
         i++
      }
      assert.equal(i,r.rows.length)
      assert.equal(sha(full),r.scores)
      begin+=b.count
      const elapsed=process.cpuUsage(used)
      cost[key]={ms:performance.now()-clock,cpu:(elapsed.user+elapsed.system)/1000,cost:{compute:work}}
      console.log(key,i,Object.entries(updates).map(([m,t])=>m+'='+t.length).join(','),Math.round(work))
      if(Object.keys(updates).length)merge(r,updates,variants,annotated(root,key,r).tags,key)
   }
   assert.equal(begin,188607)
   for(const {name,meta} of bank){
      const v=variants[name]
      assert.equal(v.logits,meta.active.length*begin)
      summarize(v,baseline.shift[1])
      console.log(name,v.changed,v.logits,v.maximum,v.gates.pass,v.sensitivity.map(q=>q.violations).join('-'))
   }
   assert.deepEqual(code,codeNow())
   putData(join(out,stem+'-summary.json.gz'),{fingerprint,code,variants,cost,registry})
}
if(import.meta.main)evaluation(...process.argv.slice(2))
