/** Trace adjudicated event changes by background and event identity.
 * Distinct positions are a second descriptive unit, not extra trials.
 * This module consumes *already frozen* outputs or proposals, never
 * feeds a label, grouping or intervention flag to a detector.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {pair} from '../../metrics.mjs'
import {matches,movement,combine} from '../matches.mjs'
import {pack} from '../../percussion/forecast.mjs'
import {readData,putData,check} from '../screen.mjs'
import {sourceBank,design} from '../scenes.mjs'
import {packet} from '../cache.mjs'
import {fingerprint} from '../signal.mjs'
import {edited} from './runtime.ts'

const measures=['gain','lost','moved','introduced','removed']
const ids=[0,1,2]
const names=['Kick','Snare','Cymbal']
const tick=t=>Math.round(t*200)
export function individual(a,b,tol){
   assert.deepEqual(a.ref,b.ref)
   const keep=pair(a.extra,b.extra,tol).matches
   const x=new Set(keep.map(r=>r.i)),y=new Set(keep.map(r=>r.j))
   const delta=Object.fromEntries(measures.map(m=>[m,[]]))
   for(const [i,t] of b.hits){
      if(!a.hits.has(i))delta.gain.push(a.ref[i])
      else if(t!==a.hits.get(i))delta.moved.push(a.ref[i])
   }
   for(const i of a.hits.keys())if(!b.hits.has(i))delta.lost.push(a.ref[i])
   delta.introduced=b.extra.filter((_,i)=>!y.has(i))
   delta.removed=a.extra.filter((_,i)=>!x.has(i))
   const score=movement(a,b,tol)
   for(const name of measures)assert.equal(delta[name].length,score[name])
   return delta
}
export function eventList({id,mask,d,actors,targets,truth,baseline,changed},out){
   const active=[...actors,...targets.filter((_,k)=>mask&(1<<k))]
   for(const w of [25,50]){
      const tol=w/1000
      const a=matches(truth,baseline,tol)
      for(const [name,calls] of Object.entries(changed)){
         const b=matches(truth,calls,tol)
         for(const k of ids){
            const r=individual(a[k],b[k],tol)
            for(const metric of measures)for(const time of r[metric]){
               let nearby=0,previous=0
               for(const t of active){
                  const offset=t.time-time
                  if(Math.abs(offset)<=.05+1e-8)nearby|=1<<t.kind
                  if(offset<-.05&&offset>=-.40)previous|=1<<t.kind
               }
               out.push({w,name,id,mask,k,metric,tick:tick(time),
                  central:+(Math.abs(time-targets[k].time)<=tol+1e-7),nearby,previous,
                  kit:d.kit,condition:d.condition})
            }
         }
      }
   }
}
export function summarize(records,rows,methods){
   const summary=[]
   for(const w of [50,25])for(const name of methods.slice(1)){
      const members=records.filter(t=>t.w===w&&t.name===name)
      const ref=combine(rows.filter(r=>r.w===w),name)
      for(const k of [-1,...ids])for(const metric of measures){
         const list=members.filter(t=>(t.k===k||k===-1)&&t.metric===metric)
         const total=k===-1?ref.all:ref.lines[k]
         assert.equal(list.length,total[metric],w+' '+name+' '+k+' '+metric)
         const sites=new Map()
         for(const r of list){
            const key=[r.id,r.k].join('/')
            if(!sites.has(key))sites.set(key,new Set())
            sites.get(key).add(r.tick)
         }
         let distinct=0,clusters=0
         for(const a of sites.values()){
            let anchor=-Infinity
            distinct+=a.size
            for(const f of [...a].sort((a,b)=>a-b))if(f-anchor>5){clusters++;anchor=f}
         }
         const near=bit=>list.filter(t=>t.nearby&(1<<bit)).length
         summary.push({ms:w,variant:name,family:names[k]||'All',metric,events:list.length,
           backgrounds:new Set(list.map(t=>t.id)).size,distinct_ticks:distinct,groups_25ms:clusters,
           centre_events:list.filter(t=>t.central).length,near_kick:near(0),near_snare:near(1),
           near_cymbal:near(2),near_bass:near(5),near_any:list.filter(t=>t.nearby).length})
      }
   }
   return summary
}
export function verify(shard){
   assert.equal(shard.fingerprint,fingerprint)
   assert.deepEqual(shard.code,check(Object.keys(shard.code)))
   assert.equal(shard.rows.length,2*(shard.end-shard.begin))
   assert.equal(shard.methods[0],'T6')
   return shard
}
export function changesFor(root,name,size,id){
   const start=Math.floor(id/size)*size
   return verify(readData(join(root,name+'-'+start+'-'+(start+size)+'.json.gz')))
}
export function applied(variants,diff){
   const changes={}
   for(const [name,list] of Object.entries(diff)){
      if(!list.length||!variants.includes(name))continue
      changes[name]=list
      for(const action of ['add','reject']){
         const op=name+'-'+action
         if(variants.includes(op))changes[op]=list.filter(x=>(x.score>0)===(action==='add'))
      }
   }
   return changes
}
function run(lab,root,stem,size,begin,end,out){
   const all=[],records=[],stock=sourceBank(lab,'validation')
   let methods,registry
   const code=check(['fifty/sites.mjs','fifty/runtime.ts','scenes.mjs','cache.mjs'])
   const time=performance.now(),used=process.cpuUsage()
   for(let j=begin;j<end;j+=size){
      const q=changesFor(root,stem,size,j)
      assert.equal(q.fold,'validation')
      if(methods){
         assert.deepEqual(q.methods,methods)
         assert.deepEqual(q.registry,registry)
      }else {methods=q.methods;registry=q.registry}
      all.push(...q.rows)
      const edits=new Map(q.changes.map(v=>[v.id*8+v.mask,v.diff]))
      assert.equal(edits.size,q.changes.length)
      for(let id=j;id<j+size;id++){
         const d=design('validation',id)
         for(const {a,truth,mask,actors,targets} of packet(root,stock,d)){
            const diff=edits.get(id*8+mask)
            if(!diff)continue
            const baseline=pack(a.hits)
            const changes=applied(methods,diff)
            const changed=Object.fromEntries(Object.entries(changes).map(([m,v])=>[m,pack(edited(a,v))]))
            eventList({id,mask,d,actors,targets,truth,baseline,changed},records)
            edits.delete(id*8+mask)
         }
      }
      assert.equal(edits.size,0)
      console.log(stem,j,records.length,Math.round(performance.now()-time))
   }
   const summary=summarize(records,all,methods)
   const c=process.cpuUsage(used)
   putData(join(root,out+'-'+begin+'-'+end+'.json.gz'),{fingerprint,begin,end,code,stem,methods,registry,
       records,summary,ms:performance.now()-time,cpu_ms:(c.user+c.system)/1000})
}
if(import.meta.main){
    const [lab,root,stem,n,a,b,dst]=process.argv.slice(2)
    run(lab,root,stem,+n,+a,+b,dst)
}
