import {mkdirSync,writeFileSync as write,readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal} from './inputs.mjs'
import {roster} from './edges-input.mjs'
import {detailSteps,DETAIL} from '../../../src/music/form-detail.ts'
import {run} from '../../../src/music/pass.ts'
const [root,base,dest,...groups]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const script=sha(file('src/music/form-detail.ts'))
for(const group of groups){
 const {records,descriptor,rate}=roster(root,base,group)
 const hashes={},times=[]
 for(const [i,r] of records.entries()){
   const x=descriptor(r)
   const start=performance.now()
   const values=run(detailSteps(x,rate))
   times.push(performance.now()-start)
   if(!values.every(Number.isFinite))throw Error('Non-finite descriptor')
   write(join(dest,sha(x)+'.f32'),values,{flag:'wx',mode:0o600})
   hashes[sha(x)]=sha(values)
   if(i%100===0)console.log(group,i)
 }
 seal(join(dest,group+'.json'),{width:DETAIL,hashes,script,times})
}
