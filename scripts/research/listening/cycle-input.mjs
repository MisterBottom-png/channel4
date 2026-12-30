import {mkdirSync,writeFileSync as write,readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal,bytes} from './inputs.mjs'
import {roster} from './edges-input.mjs'
import {attach,cycleSteps,CYCLE} from './cycle-context.ts'
import {DETAIL} from '../../../src/music/form-detail.ts'
import {run} from '../../../src/music/pass.ts'
const [root,base,dest,...groups]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const script=sha(file('scripts/research/listening/cycle-context.ts'))
for(const group of groups){
 const {records,descriptor,rate}=roster(root,base,group)
 const dir=join(base,"detail"),original=unseal(join(dir,group+".json"))
 const hashes={},times=[]
 for(const [i,r] of records.entries()){
   const x=descriptor(r)
   const start=performance.now()
   const fine=new Float32Array(bytes(join(dir,r.hash+'.f32')))
   if(sha(fine)!==original.hashes[r.hash])throw Error('Mismatched extension')
   const values=attach(fine,run(cycleSteps(x,rate)))
   if(values.length*DETAIL!==fine.length*(DETAIL+CYCLE))throw Error('Feature widths')
   times.push(performance.now()-start)
   if(!values.every(Number.isFinite))throw Error('Non-finite descriptor')
   write(join(dest,sha(x)+'.f32'),values,{flag:'wx',mode:0o600})
   hashes[sha(x)]=sha(values)
   if(i%100===0)console.log(group,i)
 }
 seal(join(dest,group+'.json'),{width:DETAIL+CYCLE,hashes,script,times})
}
