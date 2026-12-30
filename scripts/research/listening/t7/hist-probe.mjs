/** Which code-only panel is the quoted "historical control"?
 * Scores the frozen T6 (nominal and the quoted looser cuts) on every
 * parametric set that needs no recordings. Diagnostic only. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {signature,sample} from '../percussion/generated.mjs'
import {load} from '../triple/correction.ts'
import {fields} from '../quiet/fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {classify} from '../../../../src/music/transients.ts'
import {pair} from '../metrics.mjs'
const [out,shard,shards]=process.argv.slice(2)
const t6=load(JSON.parse(file(new URL('../triple/candidate.json',import.meta.url),'utf8')))
const kinds=['impact','strike','tick'],loose=[t6.cuts[0],.26,.05]
const sets=['first-validation','broad-validation','noise-validation','first-reserve','broad-reserve','noise-reserve']
const rows=[]
for(const set of sets){
 const {group}=signature(set)
 for(const [i,seed] of group.entries()){
  if(i%shards!=shard)continue
  const {x,truth}=sample(set,seed)
  const probs=[]
  const nominal=t6.detect(x,x,p=>probs.push(p.slice()))
  const {pcm,air}=collectInput(x),list=fields(pcm,12000,air)
  let at=0
  const wide=classify(list,pcm.length/12000,()=>probs[at++],loose)
  const row={set,seed,seconds:x.length/48000,n:truth.length,ref:[0,0,0]}
  for(const [name,ev] of [['t6',nominal],['loose',wide]])for(const tol of [.05,.025]){
   const c=[0,1,2].map(k=>{
    const ref=truth.filter(e=>e[0]===k).map(e=>e[1]).sort((a,b)=>a-b)
    const est=ev.filter(e=>e.kind===kinds[k]).map(e=>e.peak)
    row.ref[k]=ref.length
    return [pair(ref,est,tol).matches.length,est.length]
   })
   row[name+tol*1000]=c
  }
  rows.push(row)
 }
}
save(`${out}/probe-${shard}.json`,JSON.stringify(rows))
