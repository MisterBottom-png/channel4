/** Score after verifying prediction integrity. No per-artist identifiers
 * or complete annotation streams enter the measurement report. */
import {unseal,seal,sha} from './inputs.mjs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {report,mean,quantile} from './metrics.mjs'
import {collectLabels,family,classReport,familyScore,collect,points,stats,interval} from './form-measures.mjs'
const [root,folds,src,dest]=process.argv.slice(2)
const {rows,group,offset,code,model,setupMs,labels}=unseal(src)
const jazz=group==='jazz'
const boundary=p=>p.beats?.[0]??boundary(p.parts[0])
const refs=jazz?ls(join(root,'jaah','features')).filter(s=>s.endsWith('.csv.gz')).sort().map((name,i)=>{
 const id=name.slice(0,-7),doc=JSON.parse(file(join(root,'jaah','annotations',id+'.json')))
 return {id:'J'+(i+1),group:sha((doc.artist||id).trim().toLowerCase()),starts:doc.parts.slice(1).map(boundary)}
}):unseal(join(folds,group+'-ref.json'))
assert.equal(refs.length,rows.length)
const complete=[],trimmed=[],classes={},tracks=[]
for(const [i,r] of rows.entries()){
 const ref=refs[i]
 assert.equal(ref.id,r.id)
 if(!jazz)assert.equal(ref.hash,r.hash)
 const seconds=r.seconds+offset
 const results={},trim={},boundary={},roles={}
 for(const [key,list] of Object.entries(r.sets)){
  const b=list.map(t=>t+offset)
  results[key]=points(ref.starts,b,seconds)
  trim[key]=points(ref.starts,b,seconds,5)
  boundary[key]=results[key].map(report)
 }
 complete.push({group:ref.group,results})
 trimmed.push({group:ref.group,results:trim})
 if(!jazz)for(const [key,details] of Object.entries(r.labels)){
   const record=collectLabels(ref.pieces,details,labels)
   record.family=family(ref.pieces,details.series,r.seconds)
   ;(classes[key]??=[]).push(record)
   roles[key]={unknown:record.unlabelled,sequence:familyScore(record.family),plain:familyScore(record.family,true)}
   for(const k of Object.keys(record.counts)){
    const {macro,coverage,agreement,total}=classReport(record.counts[k],labels)
    roles[key][k]={macro,coverage,agreement,total}
   }
 }
 tracks.push({id:group[0].toUpperCase()+String(i+1).padStart(3,'0'),seconds:r.seconds,boundary,
  roles,runtime:r.ms,deviation:r.deviation})
}
const aggregate={},labelsByModel={},packing={}
for(const key of Object.keys(rows[0].sets)){
 const score=rows=>[0,1].map(j=>stats(rows.map(row=>row.results[key][j])))
 const full=score(complete)
 const paired=interval(complete,key)
 const changes=tracks.map(t=>t.boundary[key][0].f1-t.boundary.legacy[0].f1)
 aggregate[key]={full,trim:score(trimmed),paired,win:changes.filter(x=>x>0).length,loss:changes.filter(x=>x<0).length}
 console.log(group,key,...full.map(x=>x.f1.toFixed(5)),full[0].detected,full[0].reference,paired.delta[0].map(x=>x.toFixed(4)))
}
for(const key of Object.keys(model)){
 const deviation=rows.map(r=>r.deviation[key]),sum=k=>deviation.reduce((s,r)=>s+r[k],0)
 packing[key]={max:Math.max(...deviation.map(r=>r.maximum)),mean:sum('sum')/sum('n'),removed:sum('removed'),added:sum('added'),
  roleFlips:sum('roleFlips'),frames:sum('n'),medianMs:quantile(rows.map(r=>r.ms[key][1])),meanMs:mean(rows.map(r=>r.ms[key][1]))}
}
for(const [key,data] of Object.entries(classes)){
 const s=collect(data,labels)
 labelsByModel[key]=s
 console.log(key,'macro by role',...[s.rule,s.frame,s.role,s.accept].map(x=>x.macro.toFixed(4)),'frames',s.frame.total,
  'pair F1',s.plain.f1?.toFixed(4),s.sequences.f1?.toFixed(4), 'fp16',packing[key])
}
const programs=['form-score.mjs','form-measures.mjs','metrics.mjs','form-labels.py']
for(const path of programs)code[path]=sha(file('scripts/research/listening/'+path))
seal(dest,{group,n:rows.length,order:'Sealed sorted roster, no artist, title or recording hash. Seconds from descriptor time zero plus fixed offset.',
 offset,code,predictions:sha(file(src)),model,setupMs,packing,labels,aggregate,labelsByModel,tracks})
