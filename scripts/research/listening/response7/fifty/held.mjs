/** Locked, one-shot evaluation with completely new kit and bass libraries.
 * Forecast all groups before any matched evaluation. Sealed outputs are
 * immutable. Completion can resume at the next missing background. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from '../../inputs.mjs'
import {fingerprint} from '../signal.mjs'
import {scene,design} from '../scenes.mjs'
import {check,putData,logSummary} from '../screen.mjs'
import {groupScore} from '../matches.mjs'
import {eventList,summarize} from './sites.mjs'
import {locked} from './registration.mjs'
import {isolate} from './isolated.mjs'
export function instruments(folder){
   const path=join(folder,'inventory.json')
   const info=unseal(path)
   assert.equal(info.code,sha(file(new URL('../prepare.py',import.meta.url))))
   assert.equal(info.manifest,sha(file(new URL('../reserved-sources.json',import.meta.url))))
   assert.equal(info.pairs,49096)
   assert.equal(info.flags,0)
   assert.equal(info.rows.length,50)
   const signals=info.rows.map(r=>{
      const data=file(join(folder,r.key+'.f32'))
      assert.equal(sha(data),r.key)
      const x=new Float32Array(new Uint8Array(data).buffer)
      assert([0,1,2,5].includes(r.id)&&x.length>0)
      return {...r,x}
   })
   for(const [k,n] of Object.entries({acoustic:30,electronic:8,plucks:12}))
       assert.equal(signals.filter(v=>v.bank===k).length,n)
   return {signals,source:sha(file(path)),info}
}
const location=(dest,id)=>join(dest,'evaluation','scene-'+id+'.json')
async function forecast(folder,dest,start,end){
   assert(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&start<end&&end<=192)
   const {model,lock}=locked()
   const {signals,source}=instruments(folder)
   mkdirSync(join(dest,'evaluation'),{recursive:true,mode:0o700})
   await isolate(model,async predict=>{
      for(let id=start;id<end;id++){
         const path=location(dest,id)
         if(!existsSync(path)){
            const t=performance.now(),u=process.cpuUsage()
            const d=design('reserve',id)
            const instance=scene(signals,d)
            const rows=[]
            for(let mask=0;mask<8;mask++){
               const {x}=instance.render(mask)
               const digest=sha(x)
               const record=await predict(x)
               assert.equal(sha(x),digest)
               rows.push({mask,digest,...record})
            }
            const c=process.cpuUsage(u)
            seal(path,{id,source,lock,rows,ms:performance.now()-t,cpu:(c.user+c.system)/1000,peak:process.resourceUsage().maxRSS})
         }
         const v=unseal(path)
         assert.equal(v.rows.length,8)
         assert.equal(v.lock,lock)
         assert.equal(v.source,source)
         assert.equal(v.id,id)
         if((id+1)%4===0)console.log('completed independent background',id+1)
      }
   })
   assert.equal(locked().lock,lock)
}
function judge(folder,dest){
   const {lock}=locked()
   const {signals,source}=instruments(folder)
   const archive=Array.from({length:192},(_,id)=>{
      const r=unseal(location(dest,id))
      assert.equal(r.source,source)
      assert.equal(r.lock,lock)
      assert.equal(r.id,id)
      assert.equal(r.rows.length,8)
      return r
   })
   const methods=['T6','T7']
   const code=check(['scenes.mjs','fifty/sites.mjs','fifty/held.mjs','fifty/transfer.ts','fifty/isolated.mjs'])
   const rows=[],records=[],costs=[]
   let cpu=0,ms=0,peak=0
   for(const trial of archive){
      const {id}=trial
      const d=design('reserve',id),s=scene(signals,d)
      const z=trial.rows.map(({mask,digest,base,observed,duration,cost,n},i)=>{
         assert.equal(i,mask)
         const {x,truth}=s.render(mask)
         assert.equal(sha(x),digest)
         const {actors,targets}=s
         eventList({id,mask,d,actors,targets,truth,baseline:base,changed:{T7:observed}},records)
         costs.push({id,mask,duration,n,...cost})
         return {truth,d,mask,targets,pred:{T6:base,T7:observed},duration}
      })
      for(const w of [50,25])rows.push(groupScore(z,methods,w))
      cpu+=trial.cpu;ms+=trial.ms;peak=Math.max(peak,trial.peak)
   }
   const summary=summarize(records,rows,methods)
   const cost={compute:costs.reduce((a,r)=>a+r.wall,0)}
   for(const w of [50,25])logSummary(rows,w,methods)
   putData(join(dest,'reserved-0-192.json.gz'),{fingerprint,begin:0,end:192,lock,fold:'reserve',
          methods,code,source,rows,records,summary,ms,cpu,peak,cost,costs})
}
if(import.meta.main){
   const [mode,folder,dest,start,end]=process.argv.slice(2)
   if(mode==='judge')judge(folder,dest)
   else {assert.equal(mode,'forecast');await forecast(folder,dest,+start,+end)}
}
