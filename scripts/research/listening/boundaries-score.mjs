/** Paired macro and pooled boundary retrieval. Inputs must be sealed before
 * reference access. Never optimize an offset between these two timelines. */
import {join} from 'node:path'
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {strict as assert} from 'node:assert'
import {pair,report,pool,mean,ratio,quantile} from './metrics.mjs'
import {interval} from './form-measures.mjs'
import {unseal,seal,sha} from './inputs.mjs'
export function modes(a,duration){
  const inner=a.filter(t=>t>0&&t<duration)
  return {inner,full:[0,...inner,duration],inset:inner.filter(t=>t>=5&&t<=duration-5),dropPair:inner.slice(1,-1)}
}
const variants=['inner','full','inset','dropPair']
const tol=[.5,3]
function details(matrix){
  const byTrack=matrix.map(report)
  const count=fn=>byTrack.reduce((s,t)=>s+fn(t),0)
  const d=byTrack.map(s=>s.extra-s.missed)
  const aggregate=report(pool(matrix))
  const macro=Object.fromEntries(['precision','recall','f1'].map(k=>[k,mean(byTrack.map(t=>t[k]??0))]))
  return {...aggregate,macro,songs:matrix.length,empty:count(r=>Number(!r.reference)),over:d.reduce((s,x)=>s+Math.max(0,x),0),
    under:d.reduce((s,x)=>s-Math.min(0,x),0),tooMany:d.filter(x=>x>0).length,tooFew:d.filter(x=>x<0).length}
}
export function summary(data,before){
 const keys=Object.keys(data[0].sets)
 assert.ok(keys.includes(before))
 const measures={},tracks=data.map((r,i)=>({id:i+1,seconds:r.seconds,by:{}}))
 for(const key of keys){
  const result={};let early=0,late=0,short=0,found=0,long=0,falseLong=0,wrong=0
  for(const name of variants){
    const paired=[]
    for(const [i,r] of data.entries()){
      const truth=modes(r.truth,r.seconds)[name]
      const predicted=modes(r.sets[key],r.seconds)[name]
      const output=tol.map(t=>pair(truth,predicted,t))
      const results={[before]:tol.map(t=>pair(truth,modes(r.sets[before],r.seconds)[name],t)),[key]:output}
      paired.push({group:r.group,results})
      const b=tracks[i].by[key]??={}
      b[name]=output.map(m=>[m.matches.length,m.detected,m.reference])
      if(name!=='inner')continue
      const matched=new Set(output[0].matches.map(m=>m.i))
      for(const m of output[0].matches){if(m.error<-.005)early++;if(m.error>.005)late++}
      for(let j=1;j<truth.length;j++){
        if(truth[j]-truth[j-1]<8){
          short++;if(matched.has(j)&&matched.has(j-1))found++
        }
      }
      const all=[0,...truth,r.seconds]
      for(let j=1;j<all.length;j++){
        if(all[j]-all[j-1]<24)continue
        const n=predicted.filter(t=>t>all[j-1]+3&&t<all[j]-3).length
        long++;if(n>0)falseLong++;wrong+=n
      }
    }
    const a=paired.map(r=>r.results[key])
    const b=paired.map(r=>r.results[before])
    const change=tol.map((_,j)=>a.map((v,i)=>(report(v[j]).f1??0)-(report(b[i][j]).f1??0)))
    const stats=tol.map((_,j)=>({...details(a.map(v=>v[j])),wins:change[j].filter(x=>x>0).length,
     losses:change[j].filter(x=>x<0).length,medianDelta:quantile(change[j])}))
    result[name]={half:stats[0],three:stats[1]}
    if(name==='inner'&&key!==before&&new Set(data.map(r=>r.group)).size>=20)
      result[name].ci=interval(paired,key,before)
  }
  measures[key]={...result,short:{both:found,intervals:short,recovered:ratio(found,short)},
    long:{spurious:wrong,split:falseLong,intervals:long},early,late}
 }
 return {measures,tracks}
}
export function reference(root,folds,group){
 if(group!=='jazz')return unseal(join(folds,group+'-ref.json'))
 const boundary=p=>p.beats?.[0]??boundary(p.parts[0])
 return ls(join(root,'jaah','features')).filter(s=>s.endsWith('.csv.gz')).sort().map((name,i)=>{
    const id=name.slice(0,-7),doc=JSON.parse(file(join(root,'jaah','annotations',id+'.json')))
    return {id:'J'+(i+1),group:sha((doc.artist||id).trim().toLowerCase()),starts:doc.parts.slice(1).map(boundary)}
 })
}
if(import.meta.main){
 const [root,folds,src,dest,before='frozen']=process.argv.slice(2)
 const forecast=unseal(src)
 const {group,offset,rows}=forecast
 assert.ok(['dev','test','jazz'].includes(group))
 const ref=reference(root,folds,group)
 assert.equal(rows.length,ref.length)
 const data=rows.map(({id,seconds,hash,sets},i)=>{
   const q=ref[i]
   assert.equal(q.id,id)
   if(group!=='jazz')assert.equal(hash,q.hash)
   return {truth:q.starts,sets:Object.fromEntries(Object.entries(sets).map(([k,a])=>[k,a.map(v=>v+offset)])),seconds:seconds+offset,group:q.group}
 })
 const result=summary(data,before)
 for(const [k,r] of Object.entries(result.measures)){
  console.log(k,r.inner.half.hits,r.inner.half.detected,r.inner.half.reference,
    ...['inner','full','inset'].flatMap(x=>[r[x].half.f1,r[x].three.f1].map(f=>(100*f).toFixed(2))),
    r.short.both,r.short.intervals,r.long.spurious,r.long.intervals)
 }
 seal(dest,{script:sha(file('scripts/research/listening/boundaries-score.mjs')),references:sha(JSON.stringify(ref)),
   predictions:sha(file(src)),group,offset,before,...result})
}
