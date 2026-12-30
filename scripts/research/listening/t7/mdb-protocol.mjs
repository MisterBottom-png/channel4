/** Protocol replication on MDB Drums with the frozen T6 only.
 * Prints pooled totals so the registered scorer can be compared with the
 * published 51.41 and 64.82. No per-song or per-class output here. */
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {load} from '../triple/correction.ts'
import {fields} from '../quiet/fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {classify} from '../../../../src/music/transients.ts'
import {pair} from '../metrics.mjs'
import {stereo48} from './wav.mjs'
const [root,out,shard,shards]=process.argv.slice(2)
const t6=load(JSON.parse(file(new URL('../triple/candidate.json',import.meta.url),'utf8')))
const kinds=['impact','strike','tick'],map={KD:0,SD:1,HH:2,CY:2}
const songs=ls(root+'/audio/full_mix').filter(f=>f.endsWith('.wav')).sort()
const rows=[]
for(const [i,f] of songs.entries()){
 if(i%shards!=shard)continue
 const [l,r]=stereo48(root+'/audio/full_mix/'+f)
 const label=file(root+'/annotations/class/'+f.replace('_MIX.wav','_class.txt'),'utf8').trim().split('\n').map(x=>x.trim().split(/\s+/))
 const mid=Float32Array.from(l,(a,j)=>(a+r[j])/2)
 for(const [way,a,b] of [['stereo',l,r],['mono',mid,mid]]){
  const probs=[]
  const nominal=t6.detect(a,b,p=>probs.push(p.slice()))
  const {pcm,air}=collectInput(a,b),list=fields(pcm,12000,air)
  let at=0
  const loose=classify(list,pcm.length/12000,()=>probs[at++],[t6.cuts[0],.26,.05])
  for(const [name,ev] of [['t6',nominal],['loose',loose]]){
   const c=[0,1,2].map(k=>{
    const ref=label.filter(e=>map[e[1]]===k).map(e=>+e[0]).sort((x,y)=>x-y)
    const est=ev.filter(e=>e.kind===kinds[k]).map(e=>e.peak)
    return [pair(ref,est,.05).matches.length,est.length,ref.length]
   })
   rows.push({way,name,c})
  }
 }
}
save(`${out}/mdb-${shard}.json`,JSON.stringify(rows))
