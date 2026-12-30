/** Score one set of same-recording proposals. Never supply the timing
 * of an intervention, its condition or the solution to an estimator. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {pack} from '../percussion/forecast.mjs'
import {sha} from '../inputs.mjs'
import {sourceBank,design} from './scenes.mjs'
import {packet} from './cache.mjs'
import {groupScore} from './matches.mjs'
import {fingerprint,revise} from './signal.mjs'
import {check,putData,logSummary} from './screen.mjs'
const stamp=(a)=>{
   const {left,right,frames,scores,accepted,pcm}=a
   return [left,right===left?null:right,frames,scores,accepted,pcm].map(x=>x&&sha(x))
}
export function forecasts(a,methods,b,protect=true){
   const orig=pack(a.hits)
   const pred={T6:orig}
   const required=protect?new Set(orig.map(t=>t.join('-'))):null
   assert.deepEqual(Object.keys(b).sort(),methods.slice(1).sort())
   for(const name of methods.slice(1)){
      const list=b[name]
      if(!list.length){pred[name]=orig;continue}
      const revised=pred[name]=pack(revise(a,list))
      if(required){
         const times=new Set(revised.map(t=>t.join('-')))
         for(const id of required)assert(times.has(id),'Change to original T6 hit')
      }
   }
   return pred
}
export function study(lab,root,fold,start,stop,tag,suite){
   const begin=Number(start),end=Number(stop),methods=['T6',...suite.methods]
   assert(['train','validation'].includes(fold)&&Number.isSafeInteger(begin)&&begin>=0&&Number.isSafeInteger(end)&&end>begin)
   assert(fold==='train'?end<=96:end<=192)
   const stock=sourceBank(lab,fold)
   const digest=()=>check(['scenes.mjs','cache.mjs','study.mjs',...suite.files])
   const code=digest(),cost={compute:0},rows=[],changes=[]
   const clock=performance.now(),u=process.cpuUsage()
   for(let id=begin;id<end;id++){
      const group=[],d=design(fold,id)
      for(const {a,truth,targets,mask,centre} of packet(root,stock,d)){
          const before=stamp(a.signal)
          const b=performance.now()
          const views=suite.views(a.signal)
          cost.compute+=performance.now()-b
          assert.deepEqual(stamp(a.signal),before)
          const pred=forecasts(a,methods,views)
          group.push({d,truth,targets,mask,pred,duration:a.duration})
          const diff=Object.fromEntries(Object.entries(views).filter(z=>z[1].length))
          if(Object.keys(diff).length)changes.push({id,mask,diff,relative:centre})
      }
      for(const w of [50,25])rows.push(groupScore(group,methods,w))
      if(id%4===3)console.log(fold,id,Math.round(performance.now()-clock),Math.round(cost.compute))
   }
   assert.deepEqual(code,digest())
   const ms=performance.now()-clock,used=process.cpuUsage(u)
   for(const w of [50,25])logSummary(rows,w,methods)
   putData(join(root,tag+'.json.gz'),{fingerprint,fold,begin,end,code,methods,ms,cost,
       cpu:(used.user+used.system)/1e3,peak:process.resourceUsage().maxRSS,rows,changes})
}
