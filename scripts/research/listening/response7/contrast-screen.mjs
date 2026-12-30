/** Pilot on train-only backgrounds. A source change invalidates all reported
 * rows, including cached pilot predictions. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal} from '../inputs.mjs'
import {pack} from '../percussion/forecast.mjs'
import {fingerprint,revise} from './signal.mjs'
import {inspect,decisions} from './counterpart.ts'
import {groupScore,combine} from './matches.mjs'
import {packet} from './cache.mjs'
import {sourceBank,design} from './scenes.mjs'
const [lab,out,name,start='0',end='24']=process.argv.slice(2)
const code=()=>Object.fromEntries(['contrast-screen.mjs','signal.mjs','counterpart.ts','matches.mjs','cache.mjs','scenes.mjs'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
const hashes=code(),rows=[],delta=[]
const names=['T6','raw','pass','single','double','permissive','half','quorum','contrast','strong']
const stock=sourceBank(lab,'train')
let elapsed=0,rawTime=0
for(let n=Number(start);n<Number(end);n++){
   const group=[]
   for(const {a,truth,targets,d,mask,centre} of packet(out,stock,design('train',n))){
      const s=a.signal
      const begin=performance.now()
      const f=inspect(s)
      const now=performance.now()
      const u=inspect(s,false)
      assert.deepEqual(decisions(s,inspect(s,true,true),'quorum'),decisions(s,f,'quorum'))
      elapsed+=now-begin;rawTime+=performance.now()-now
      const pred={T6:pack(a.hits)}
      for(const key of names.slice(1)){
         const calls=decisions(s,key==='raw'?u:f,key)
         pred[key]=pack(revise(a,calls))
         if(key==='pass')for(const v of calls){
           const frame=s.frames[v.i],neighbors=truth.filter(([k])=>k===v.k)
           const diff=Math.min(...neighbors.map(([,t])=>Math.abs(t-frame/200)))
           const row=f.find(x=>x.i===v.i&&x.k===v.k)
           delta.push({n,mask,at:frame/200,diff,delta:frame/200-centre,...row})
         }
      }
      group.push({d,truth,targets,mask,pred,duration:a.duration})
   }
   for(const window of [25,50])rows.push(groupScore(group,names,window))
   if(n%4===3)console.log(n,Math.round(elapsed),delta.length)
}
const scores={}
for(const w of [50,25]){
 const subset=rows.filter(z=>z.w===w)
 scores[w]={}
 for(const name of names){
   const b=scores[w][name]=combine(subset,name),a=b.all
   console.log(w,name,a.recovered,a.falseResponse,[a.gain,a.lost,a.introduced,a.removed],b.lines.map(x=>[x.gain,x.introduced]),b.trio.same,b.trio.confirmed)
 }
}
console.log('cost',Math.round(elapsed),Math.round(rawTime),'per',scores[50].T6.seconds)
assert.deepEqual(code(),hashes)
seal(join(out,name+'.json'),{hashes,fingerprint,elapsed,rawTime,scores,delta,rows})
