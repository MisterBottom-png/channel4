/** Score isolated interventions. Every unique background gets its own
 * record. Paired inference, scoring and reporting are separate steps. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {pack} from '../percussion/forecast.mjs'
import {sha} from '../inputs.mjs'
import {sourceBank,design} from './scenes.mjs'
import {packet} from './cache.mjs'
import {groupScore,combine,metrics} from './matches.mjs'
import {analyse,fingerprint,revise} from './signal.mjs'
import {branches,combinations,collect,extended} from './variants.ts'

export const methods=['T6',...branches,...combinations]
export const outputs=['bass/experiment.ts','snare/experiment.ts','overlap/experiment.ts','overlap/elastic.ts',
 'overlap/wave.ts','overlap/spectrum.ts','types.ts','variants.ts','counterpart.ts','matches.mjs','signal.mjs','screen.mjs']
export const check=(extra=[])=>Object.fromEntries([...outputs,...extra].map(name=>[name,sha(file(new URL(name,import.meta.url)))]))
export function putData(dest,record){
   const b=gzipSync(JSON.stringify(record)+'\n',{level:6})
   put(dest,b,{mode:0o600,flag:'wx'})
   put(dest+'.sha256',sha(b)+'\n',{mode:0o600,flag:'wx'})
}
export function readData(src){
 const b=file(src)
 assert.equal(sha(b),file(src+'.sha256','utf8').trim())
 return JSON.parse(gunzipSync(b))
}
const rescore=(l,r)=>analyse(l,r).signal
export function evaluate(a,cost){
 const signal=a.signal
 const {left,right,pcm,frames,scores,accepted}=signal
 const channels=left===right?[left]:[left,right]
 const memory=[...channels,pcm,frames,scores,accepted]
 const before=memory.map(sha)
 const begin=performance.now()
 const b=collect(signal,rescore,(name,n)=>cost[name]=(cost[name]??0)+n)
 const views=extended(signal,b)
 assert.deepEqual(memory.map(sha),before)
 assert.deepEqual(Object.keys(views).sort(),methods.slice(1).sort())
 cost.compute=(cost.compute??0)+(performance.now()-begin)
 return views
}
export function predictions(a,views,cuts=a.signal.cuts){
 const orig=pack(cuts===a.signal.cuts?a.hits:revise(a,[],cuts))
 const all={T6:orig}
 for(const name of methods.slice(1)){
   const v=views[name]
   all[name]=v.length?pack(revise(a,v,cuts)):orig
 }
 return all
}
export function logSummary(rows,w=50,which=methods){
 const subset=rows.filter(q=>q.w===w)
 for(const name of which){
   const t=combine(subset,name),c=t.trio,v=t.all
   console.log(w,name,v.recovered,v.falseResponse,v.quietClean,
      [c.complete,c.same,c.confirmed].join('/'),[v.gain,v.lost,v.introduced,v.removed].join('/'),
      t.lines.map(r=>[r.gain,r.introduced].join(':')).join(' '),(metrics(v,t.seconds).f1*100).toFixed(3))
 }
}
export function batch(lab,base,fold,begin,end,out){
  assert(['validation','train'].includes(fold))
  assert(Number.isInteger(begin)&&begin>=0&&Number.isInteger(end)&&end>begin)
  if(fold==='validation')assert(end<=192)
  const hashes=()=>check(['scenes.mjs','cache.mjs'])
  const code=hashes(),stock=sourceBank(lab,fold),cost={},rows=[],changes=[]
  const start=performance.now(),cpu=process.cpuUsage()
  for(let id=begin;id<end;id++){
     const group=[]
     const d=design(fold,id)
     for(const {a,truth,targets,mask,centre} of packet(base,stock,d)){
        const views=evaluate(a,cost)
        const pred=predictions(a,views)
        group.push({d,truth,targets,mask,pred,duration:a.duration})
        const diff=Object.fromEntries(branches.map(m=>[m,views[m].map(q=>[q.i,q.k,q.score,q.reason])]).filter(([,v])=>v.length))
        if(Object.keys(diff).length)changes.push({id,mask,diff,relative:centre})
     }
     for(const w of [50,25])rows.push(groupScore(group,methods,w))
     if(id%4===3)console.log(fold,id,Math.round(performance.now()-start),Math.round(cost.compute))
  }
  assert.deepEqual(code,hashes())
  logSummary(rows,50)
  logSummary(rows,25)
  const ms=performance.now()-start,used=process.cpuUsage(cpu)
  putData(join(base,out+'.json.gz'),{fingerprint,fold,begin,end,code,methods,ms,cost,
     cpu:(used.user+used.system)/1e3,peak:process.resourceUsage().maxRSS,rows,changes})
}
if(import.meta.main){
 const [lab,base,fold,start,end,out]=process.argv.slice(2)
 batch(lab,base,fold,Number(start),Number(end),out)
}
