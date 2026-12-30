/** Measure a registered blind ablation, plus the sensitivity to stricter
 * deduplication. No automatic parameter or model selection. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {vector} from './edges-input.mjs'
import {summary,reference} from './boundaries-score.mjs'
import {functions} from '../../../src/music/form-context.ts'
import {classReport} from './form-measures.mjs'
import {mean,quantile} from './metrics.mjs'

/** These are raw training activations, not calibrated posterior probabilities.
 * Compare to a binary 0.5 s support region, including negatives and edges.
 * Confidence of a particular reported cut is a separate measurement. */
function calibration(){
 const buckets=Array.from({length:10},()=>({n:0,correct:0,sum:0}))
 let squares=0,n=0
 return {
  add(p,y){
    const b=buckets[Math.max(0,Math.min(9,Math.floor(p*10)))]
    b.n++;b.correct+=y;b.sum+=p
    squares+=(p-y)**2;n++
  },
  result(){
    return {brier:n?squares/n:null,ece:n?buckets.reduce((s,b)=>s+Math.abs(b.sum-b.correct),0)/n:null,buckets,n}
  }
 }
}
function detail(rows,refs,offset,key){
 const counts=functions.map(()=>functions.map(()=>0))
 const frames=calibration()
 const by=[]
 let total=0
 for(const [i,row] of rows.entries()){
   const ref=refs[i]
   const {p:blob,arg,v}=row.traces[key]
   const p=vector(blob)
   assert.equal(sha(p),v)
   const labels=Buffer.from(arg,'base64')
   assert.equal(labels.length,p.length)
   const mat=functions.map(()=>functions.map(()=>0))
   let cursor=0,k=0
   for(let j=0;j<p.length;j++){
     const t=j*.25+offset
     while(k<ref.starts.length&&ref.starts[k]<t-.5)k++
     frames.add(p[j],+(k<ref.starts.length&&ref.starts[k]<=t+.5))
     if(!ref.pieces)continue
     while(cursor+1<ref.pieces.length&&ref.pieces[cursor+1].start<=t)cursor++
     const seg=ref.pieces[cursor]
     const index=functions.indexOf(seg?.role)
     if(index<0||t<seg.start||seg.end!=null&&t>=seg.end)continue
     assert.ok(labels[j]<7)
     counts[index][labels[j]]++
     mat[index][labels[j]]++
     total++
   }
   if(ref.pieces)by.push(mat)
 }
 const roles=total?classReport(counts,functions):null
 return {frames:frames.result(),roles,by}
}
export function measures(f,refs,audit=null){
 const {rows,group,offset}=f
 const data=rows.map(({id,seconds,hash,sets},i)=>{
   const q=refs[i]
   assert.equal(q.id,id)
   if(group!=='jazz')assert.equal(hash,q.hash)
   return {truth:q.starts,sets:Object.fromEntries(Object.entries(sets).map(([k,a])=>[k,a.map(v=>v+offset)])),seconds:seconds+offset,group:q.group}
 })
 const scores=summary(data,'frozen')
 const profiles=Object.fromEntries(Object.keys(rows[0].traces).map(key=>[key,detail(rows,refs,offset,key)]))
 const cost=Object.fromEntries(Object.keys(rows[0].costs).map(key=>[key,rows[0].costs[key].map((_,i)=>{
   const samples=rows.map(r=>r.costs[key][i])
   return {n:samples.length,median:quantile(samples),p95:quantile(samples,.95),mean:mean(samples)}
 })]))
 if(audit){
   assert.equal(audit.n,rows.length)
   assert.equal(audit.split,group)
   const retain=audit.entries.filter((e,i)=>{assert.equal(i+1,e.index);return !e.reasons.length}).map(e=>e.index-1)
   scores.audit={n:retain.length,include:retain.map(i=>i+1),excluded:audit.counts,
      measures:summary(retain.map(i=>data[i]),'frozen').measures}
 }
 return {...scores,profiles,cost}
}
if(import.meta.main){
 const [root,base,src,dest,audit]=process.argv.slice(2)
 const f=unseal(src)
 const {group,lineage}=f
 assert.ok(['dev','test','jazz'].includes(group))
 const refs=reference(root,base,group)
 assert.equal(refs.length,f.rows.length)
 const scores=measures(f,refs,audit?unseal(audit):null)
 for(const [key,r] of Object.entries(scores.measures)){
  const [a,b]=[r.inner.half,r.inner.three]
  const show=x=>(100*x).toFixed(2)
  console.log(key,a.hits,a.detected,a.reference,...[a.precision,a.recall,a.f1,b.precision,b.recall,b.f1,
    r.full.half.f1,r.full.three.f1].map(show),a.wins,a.losses)
 }
 const code=Object.fromEntries(['hierarchy-score','boundaries-score','metrics','form-measures'].map(k=>[k,sha(file('scripts/research/listening/'+k+'.mjs'))]))
 seal(dest,{group,lineage,code,predictions:sha(file(src)),references:sha(JSON.stringify(refs)),
    auditHash:audit?sha(file(audit)):undefined,...scores})
}
