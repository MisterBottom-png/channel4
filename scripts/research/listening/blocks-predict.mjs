import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {seal,unseal,sha} from './inputs.mjs'
import {vector,roster} from './edges-input.mjs'
import {recoverBorders} from '../../../src/music/form-peaks.ts'
import {regularUnits,harmonyBlocks,harmonicSimilarity,blocks} from '../../../src/music/blocks.ts'
const [root,base,src,dest]=process.argv.slice(2)
const {rows,group,offset}=unseal(src)
const {records,descriptor,rate}=roster(root,base,group)
const output=rows.map((r,j)=>{
 const samples=descriptor(records[j])
 assert.equal(sha(samples),r.hash)
 const p=vector(r.p),roles=vector(r.roles),seconds=r.seconds
 const frozen=r.borders
 const sets={frozen,adaptive:recoverBorders(p,roles)}
 for(const step of [1,2]){
  const units=regularUnits(seconds,step)
  const core=harmonyBlocks(samples,rate,units)
  for(const band of [7,64]){
   const b=blocks(units.length,(i,k)=>harmonicSimilarity(core,i,k),band)
   const by=b.segment()
   const sparse=b.segment(.87,3)
   const g='s'+step+'b'+band
   sets[g]=by.map(i=>units[i].start)
   sets[g+'coarse']=sparse.map(i=>units[i].start)
   const measure=(t,method)=>{
     const pos=t/step
     if(method==='novel'){
       let a=-1
       for(let i=Math.max(0,Math.floor(pos)-1);i<=Math.min(b.novelty.length-1,Math.ceil(pos)+1);i++)
         a=Math.max(a,b.novelty[i]*(1-.52*Math.abs(i-pos)))
       return Math.max(-1,Math.min(1,(a-.15)*3))
     }
     const list=method==='match'?by:sparse
     const ok=list.some(i=>Math.abs(pos-i)<=1)
     return ok?.75:-.4
   }
   for(const method of ['novel','match','sparse'])for(const scale of [.04,.10]){
    // Re-weight candidates only at the acoustic maxima. Never select
    // the nearest cut in a different time base as the new timestamp.
    const delta=p.map((_,i)=>scale*measure(i*.25,method))
    const quality=p.map((v,i)=>Math.min(.99999,Math.max(0,v+delta[i])))
    sets[g+method+Math.round(scale*100)]=recoverBorders(quality,roles)
   }
  }
 }
 if(j%30===0)console.log(group,j)
 return {id:r.id,hash:r.hash,seconds,sets}
})
const code={}
for(const path of ['scripts/research/listening/blocks-predict.mjs','src/music/form-peaks.ts','src/music/blocks.ts'])
 code[path]=sha(file(path))
seal(dest,{activations:sha(file(src)),code,group,offset,rows:output})
