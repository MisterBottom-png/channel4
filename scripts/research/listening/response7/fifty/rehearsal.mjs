/** Score the 192 development backgrounds with model decisions frozen at
 * the legacy operating points. Matched variants are evaluated separately.
 * All network computations and event selection use the runtime decoder. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {models,files} from './sweep.mjs'
import {take,layout} from './matrix.mjs'
import {eligible,logits,edits} from './actions.ts'
import {edited} from './runtime.ts'
import {sourceBank,design} from '../scenes.mjs'
import {packet} from '../cache.mjs'
import {check,putData,logSummary,readData} from '../screen.mjs'
import {fingerprint} from '../signal.mjs'
import {pack} from '../../percussion/forecast.mjs'
import {groupScore} from '../matches.mjs'
import {existsSync} from 'node:fs'

export function project(lab,root,folder,features,tag,start,stop,stem,expand=false){
   const codeNow=()=>check([...files,'fifty/matrix.mjs','fifty/rehearsal.mjs','scenes.mjs','cache.mjs'])
   const code=codeNow()
   const setup=layout(features)
   const all=models(join(folder,tag))
   const bank=all.filter(t=>!t.name.endsWith('-add')&&!t.name.endsWith('-reject')&&!/-[012]$/.test(t.name))
   const methods=['T6',...bank.flatMap(({name,d})=>expand&&d.policy.some(x=>x.reject)&&d.policy.some(x=>x.add)?
          [name,name+'-add',name+'-reject']:[name])]
   const stock=sourceBank(lab,'validation')
   const registry=Object.fromEntries(bank.map(({name,d,meta})=>{
      assert(!d.wave&&d.columns.every(i=>setup.columns.includes(i)))
      return [name,meta.digest]
   }))
   const begin=+start,end=+stop
   assert(begin>=0&&begin<end&&end<=192)
   const rows=[],changes=[],cost={compute:0,measure:0}
   const used=process.cpuUsage(),clock=performance.now()
   const dst=join(root,stem+'-'+begin+'-'+end+'.json.gz')
   if(existsSync(dst+'.sha256')){
      const prev=readData(dst)
      assert.deepEqual(prev.registry,registry)
      assert.deepEqual(prev.code,code)
      assert.deepEqual(prev.methods,methods)
      return
   }
   for(let id=begin;id<end;id++){
      const group=[],d=design('validation',id),stage=take(features,id,setup)
      for(const {a,truth,targets,mask,centre} of packet(root,stock,d)){
         const input=stage.next(a)
         const t=performance.now()
         const slots=eligible(input.signal)
         const pred={T6:pack(a.hits)}
         const diff={}
         function output(name,v){
            pred[name]=v.length?pack(edited(input,v)):pred.T6
         }
         for(const {name,d} of bank){
            const z=logits(d,input,false,slots)
            const list=edits(d,input.signal,z,[],slots)
            output(name,list)
            if(list.length)diff[name]=list
            if(methods.includes(name+'-add')){
               output(name+'-add',list.filter(e=>e.score>0))
               output(name+'-reject',list.filter(e=>!e.score))
            }
         }
         cost.compute+=performance.now()-t
         if(Object.keys(diff).length)changes.push({id,mask,diff,relative:centre})
         group.push({d,truth,targets,mask,pred,duration:a.duration})
      }
      stage.finish()
      const t=performance.now()
      for(const w of [50,25])rows.push(groupScore(group,methods,w))
      cost.measure+=performance.now()-t
      if(id%4===3)console.log(id,Math.round(performance.now()-clock),Math.round(cost.compute))
   }
   assert.deepEqual(code,codeNow())
   const ms=performance.now()-clock,q=process.cpuUsage(used)
   for(const w of [50,25])logSummary(rows,w,methods)
   putData(dst,{fingerprint,fold:'validation',begin,end,code,methods,registry,ms,cost,
       cpu:(q.user+q.system)/1e3,peak:process.resourceUsage().maxRSS,rows,changes})
}
if(import.meta.main)project(...process.argv.slice(2))
