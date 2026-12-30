/** Validate extra heads whose inputs go beyond the development matrix.
 * Start with the actual audio, hash its T6 pass and use a single archive.
 * Reuse the same input for each candidate, then measure all edited calls
 * after suppression. No model sees any other recording or selection. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {sha} from '../../inputs.mjs'
import {fields} from '../../quiet/fields.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {collectInput} from '../../../../../src/music/tiles.ts'
import {pack} from '../../percussion/forecast.mjs'
import {sourceBank,design,scene} from '../scenes.mjs'
import {cachePath,compress,openPacket} from '../cache.mjs'
import {fingerprint,t6} from '../signal.mjs'
import {check,putData,logSummary,readData} from '../screen.mjs'
import {groupScore} from '../matches.mjs'
import {models,files} from './sweep.mjs'
import {archive} from './observation.ts'
import {eligible,logits,edits} from './actions.ts'
import {edited} from './runtime.ts'
import {eventList,summarize,applied} from './sites.mjs'

export function project(lab,root,folder,tag,base,first,last){
   const codeNow=()=>check([...files,'fifty/sites.mjs','fifty/extension.mjs','scenes.mjs','cache.mjs'])
   const code=codeNow()
   const bank=models(join(folder,tag))
   assert(bank.every(t=>!t.d.wave&&t.d.active))
   const methods=['T6',...bank.flatMap(({name,d})=>d.policy.some(x=>x.reject)&&d.policy.some(x=>x.add)?
          [name,name+'-add',name+'-reject']:[name])]
   const stock=sourceBank(lab,'validation')
   const registry=Object.fromEntries(bank.map(({name,meta})=>[name,meta.digest]))
   const begin=+first,end=+last
   assert(begin>=0&&begin<end&&end<=192)
   const columns=[...new Set(bank.flatMap(t=>t.d.columns))]
   const rows=[],changes=[],cost={compute:0,measure:0,archive:0},records=[]
   const used=process.cpuUsage(),clock=performance.now()
   const dst=join(root,base+'-'+begin+'-'+end+'.json.gz')
   if(existsSync(dst+'.sha256')){
      const prev=readData(dst)
      assert.deepEqual(prev.registry,registry)
      assert.deepEqual(prev.code,code)
      assert.deepEqual(prev.methods,methods)
      return
   }
   for(let id=begin;id<end;id++){
      const group=[],d=design('validation',id),s=scene(stock,d)
      const {b,files:prior}=openPacket(cachePath(root,d))
      assert.deepEqual(b.d,d)
      for(const [mask,o] of prior.entries()){
         const {x,truth}=s.render(mask)
         const {targets,actors,centre}=s
         assert.equal(sha(x),o.digest)
         let t=performance.now()
         const {pcm,air}=collectInput(x)
         const list=fields(pcm,12000,air)
         const a=archive(t6,columns,list,pcm.length/12000,()=>patches(x),lowPitch(pcm))
         const m=compress(a)
         for(const name of ['check','events','n'])assert.equal(m[name],o[name])
         cost.archive+=performance.now()-t
         t=performance.now()
         const slots=eligible(a.signal),baseline=pack(a.hits)
         const diff={},pred={T6:baseline},changed={}
         for(const {name,d} of bank){
            const scores=logits(d,a,false,slots)
            const v=edits(d,a.signal,scores,[],slots)
            if(v.length)diff[name]=v
         }
         cost.compute+=performance.now()-t
         t=performance.now()
         if(Object.keys(diff).length){
             changes.push({id,mask,diff,relative:centre})
             const seen=new Map()
             for(const [name,v] of Object.entries(applied(methods,diff))){
                if(!v.length)continue
                const key=JSON.stringify(v)
                if(!seen.has(key))seen.set(key,pack(edited(a,v)))
                changed[name]=seen.get(key)
             }
             eventList({id,mask,d,actors,targets,truth,baseline,changed},records)
         }
         for(const name of methods.slice(1))pred[name]=changed[name]??baseline
         group.push({d,truth,targets,mask,pred,duration:a.duration})
         cost.measure+=performance.now()-t
      }
      const t=performance.now()
      for(const w of [50,25])rows.push(groupScore(group,methods,w))
      cost.measure+=performance.now()-t
      if(id%4===3)console.log(id,Math.round(performance.now()-clock),Math.round(cost.compute))
   }
   const summary=summarize(records,rows,methods)
   assert.deepEqual(code,codeNow())
   const ms=performance.now()-clock,q=process.cpuUsage(used)
   for(const w of [50,25])logSummary(rows,w,methods)
   putData(dst,{fingerprint,fold:'validation',begin,end,code,methods,registry,ms,cost,
       cpu:(q.user+q.system)/1e3,peak:process.resourceUsage().maxRSS,rows,changes,records,summary})
}
if(import.meta.main)project(...process.argv.slice(2))
