/** Training-only candidate inspection, not event scoring. */
import {writeFileSync} from 'node:fs'
import {analyse} from '../signal.mjs'
import {training,modes,scene} from './stimuli.mjs'
import {evidence,changes} from './experiment.ts'

const [root,output,count,detail]=process.argv.slice(2)
const kits=training(root),rows=[]
for(const mode of modes)for(let j=0;j<Number(count);j++){
   const set=scene(kits,j,mode)
   for(const mask of detail?[0,1,2,3,4,5,6,7]:[3,5,6,7]){
      const {x,truth}=set.render(mask)
      const a=analyse(x),s=a.signal,ev=evidence(s)
      const edits=changes(s,ev)
      for(const row of ev){
         const {i,k,t}=row
         const center=Math.abs(t/200-set.added[k])<.05
         if(mask!==7&&!center&&!(detail&&edits.some(r=>r.k===k&&r.i===i)))continue
         const valid=truth.some(([kind,time])=>kind===k&&Math.abs(time-t/200)<=.0250001)
         const apply=edits.some(r=>r.k===k&&r.i===i)
         const distance=1000*Math.min(...truth.filter(([kind])=>kind===k).map(([,time])=>Math.abs(time-t/200)))
         rows.push({mode,j,intervention:mask,center,valid,apply,distance,...row})
      }
   }
   if(j%4===3)console.log(mode,j+1,rows.length)
}
writeFileSync(output,JSON.stringify(rows),{flag:'wx'})
