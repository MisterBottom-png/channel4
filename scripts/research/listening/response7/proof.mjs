/** Extra ablations. Reuse each unchanged panel's already verified results.
 * Rematch any changed clips and recompute the full affected panel. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {unseal} from '../inputs.mjs'
import {pack} from '../percussion/forecast.mjs'
import {development} from '../triple/feed.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {criteria,perturb,terse} from '../triple/validation6.mjs'
import {measures} from '../triple/effect.mjs'
import {fingerprint,revise} from './signal.mjs'
import {reference,cuts} from './development.mjs'
import {check,putData,readData} from './screen.mjs'
import {replay,comparePanels} from './legacy.mjs'
function summary(v,control){
   const test=perturb(v.shift,control)
   v.safe=test.map(t=>({shift:t.shift,safe:t.pass27,tough:t.passStrict,bass:t.bass}))
   v.gates=criteria(v.shift[1],control)
}
export function archived(root,cache,out,tag,suite){
   const ref=readData(join(out,'legacy-summary.json.gz'))
   const preflight=unseal(join(out,'base-dev.json'))
   const hashes=()=>check(['legacy.mjs','development.mjs','proof.mjs',...suite.files])
   const code=hashes()
   assert.equal(preflight.fingerprint,fingerprint)
   assert.equal(ref.fingerprint,fingerprint)
   assert.deepEqual(ref.code,check(['legacy.mjs','development.mjs']))
   const {events}=reference(root)
   const baseline=ref.variants.T6
   const variants={T6:baseline},cost={}
   for(const name of suite.methods)variants[name]=structuredClone(baseline)
   for(const key of development){
      const start=performance.now(),used=process.cpuUsage()
      let work=0,i=0
      const r=events.sets[key]
      const updates={}
      assert.equal(preflight.rows.find(q=>q.panel===key).scoreHash,r.scores)
      for(const a of replay(root,cache,key,r)){
         const before=performance.now()
         const changes=suite.views(a.signal)
         work+=performance.now()-before
         assert.deepEqual(Object.keys(changes).sort(),[...suite.methods].sort())
         for(const [name,list] of Object.entries(changes)){
            if(!list.length)continue
            const calls=cuts.map(c=>pack(revise(a,list,c)))
            if(JSON.stringify(calls)!==JSON.stringify(r.rows[i].events)){
               const required=r.rows[i].events
               for(const [j,test] of calls.entries()){
                  const seen=new Set(test.map(t=>t.join('-')))
                  for(const y of required[j])assert(seen.has(y.join('-')))
               }
               ;(updates[name]??=[]).push({i,calls})
            }
         }
         i++
      }
      assert.equal(i,r.rows.length)
      const elapsed=process.cpuUsage(used)
      cost[key]={ms:performance.now()-start,cpu:(elapsed.user+elapsed.system)/1000,cost:{compute:work}}
      console.log(key,i,Object.entries(updates).map(([m,t])=>m+'='+t.length).join(','),Math.round(work))
      if(!Object.keys(updates).length)continue
      const {tags}=annotated(root,key,r)
      const memo=new Map()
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
            if(j!==1)continue
            v.diff[key]=Object.fromEntries([.025,.05].map(d=>[d*1000,comparePanels(a,b,tags,d)]))
            const compact=({body,confusion,recalls,extra})=>({body:{total:body.total,per:body.per,missing:body.missing,
                seconds:body.seconds},bass:confusion.bass?.wrong[0]??0,recalls,triple:extra?.triple})
            v.sets[key]={counts:z.counts,ghost:z.ghost,info:{25:compact(z.details[25]),50:compact(z.details[50])}}
         }
      }
   }
   for(const v of Object.values(variants)){
      summary(v,baseline.shift[1])
      delete v.change
   }
   assert.deepEqual(code,hashes())
   putData(join(out,tag+'-summary.json.gz'),{fingerprint,code,variants,cost})
}
if(import.meta.main){
   const [root,cache,out,tag,runner]=process.argv.slice(2)
   assert(/^[a-z0-9-]+\.mjs$/.test(runner))
   const {suite}=await import('./'+runner)
   archived(root,cache,out,tag,suite)
}
