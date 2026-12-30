import {mean,ratio,report,pair,pool,quantile} from './metrics.mjs'
import {random} from './controls.mjs'

const zeros=(h,w)=>Array.from({length:h},()=>Array(w).fill(0))
export function classReport(matrix,names){
 const perClass={}
 let total=0,correct=0,known=0
 for(const [i,name] of names.entries()){
  const tp=matrix[i][i],ref=matrix[i].reduce((s,v)=>s+v,0),est=matrix.reduce((s,x)=>s+x[i],0)
  total+=ref
  correct+=tp
  known+=est
  perClass[name]={ref,est,tp,f1:ratio(2*tp,ref+est),p:ratio(tp,est),r:ratio(tp,ref)}
 }
 return {perClass,macro:mean(Object.values(perClass).map(x=>x.f1).filter(x=>x!=null)),agreement:ratio(correct,total),
   coverage:ratio(known,total),given:ratio(correct,known),correct,known,total,matrix}
}
export function collectLabels(ref,detail,names){
 const {frame,series}=detail
 const counts=Object.fromEntries(['rule','frame','role','accept'].map(s=>[s,zeros(names.length,names.length+1)]))
 const general=series.map(x=>[x.role,x.accept,x.rule])
 let unlabelled=0
 for(let i=0,r=0,h=0;i<frame.length;i++){
  const t=i*.25
  while(r+1<ref.length&&ref[r+1].start<=t)r++
  while(h+1<series.length&&series[h+1].start<=t)h++
  const item=ref[r],target=names.indexOf(item?.role)
  if(!item||item.start>t||item.end!=null&&item.end<=t||target<0){unlabelled++;continue}
  const [tag,accept,rule]=general[h]
  const idx=name=>name==='unknown'?names.length:names.indexOf(name)
  for(const [key,pick] of Object.entries({rule:idx(rule),role:idx(tag),frame:frame[i],accept:idx(accept)}))
   counts[key][target][pick]++
 }
 return {unlabelled,counts}
}
/** Pair one-second centers across DIFFERENT annotated intervals only.
 * A single overlong segment cannot claim perfect self-retrieval. A
 * changed or extended letter variant belongs to the same family. */
export function family(ref,series,seconds){
 const frames=[]
 for(let i=.5,r=0,h=0;i<seconds;i++){
  while(r+1<ref.length&&ref[r+1].start<=i)r++
  while(h+1<series.length&&series[h+1].start<=i)h++
  const p=ref[r]
  if(!p||!p.letter||p.start>i||p.end!=null&&p.end<=i)continue
  frames.push({r,h,id:p.letter[0].toUpperCase(),plain:series[h].plain,family:series[h].family})
 }
 let total=0,actual=0,similar=0,harmonic=0,correct=0,same=0
 for(let i=0;i<frames.length;i++)for(let j=0;j<i;j++){
   const a=frames[i],b=frames[j]
   if(a.r===b.r)continue
   total++
   const ref=a.id===b.id
   if(ref)actual++
   if(a.h===b.h)continue
   if(a.family===b.family){similar++;if(ref)correct++}
   if(a.plain===b.plain){harmonic++;if(ref)same++}
 }
 return {total,actual,similar,harmonic,correct,same}
}
export function familyScore(t,pure=false){
 const tp=pure?t.same:t.correct,n=pure?t.harmonic:t.similar
 return {tp,detected:n,reference:t.actual,pairs:t.total,precision:ratio(tp,n),recall:ratio(tp,t.actual),f1:ratio(2*tp,n+t.actual)}
}
export function collect(rows,names){
 const sum=k=>rows.reduce((s,r)=>s+r.family[k],0)
 const family=Object.fromEntries(Object.keys(rows[0].family).map(k=>[k,sum(k)]))
 const result={plain:familyScore(family,true),sequences:familyScore(family)}
 for(const k of Object.keys(rows[0].counts)){
  const matrix=zeros(names.length,names.length+1)
  for(const row of rows)for(let i=0;i<names.length;i++)for(let j=0;j<=names.length;j++)matrix[i][j]+=row.counts[k][i][j]
  result[k]=classReport(matrix,names)
  result[k].recordingMacro=mean(rows.map(r=>classReport(r.counts[k],names).agreement).filter(v=>v!=null))
 }
 result.unlabelled=rows.reduce((s,r)=>s+r.unlabelled,0)
 return result
}
export function points(ref,est,duration,trim=0){
 const internal=a=>a.filter(t=>t>0&&t<duration&&t>=trim&&t<=duration-trim)
 const a=internal(ref),b=internal(est)
 return [.5,3].map(t=>pair(a,b,t))
}
export function stats(series){
 const values=report(pool(series))
 const gap=series.map(x=>x.detected-x.reference)
 return {...values,macro:mean(series.map(x=>x.reference+x.detected?2*x.matches.length/(x.reference+x.detected):0)),
  tooMany:gap.filter(x=>x>0).length,tooFew:gap.filter(x=>x<0).length,
  over:gap.reduce((s,x)=>s+Math.max(0,x),0),under:gap.reduce((s,x)=>s-Math.min(0,x),0)}
}
export function interval(rows,estimate,reference='legacy',boots=2000,seed=42381){
 const rng=random(seed)
 const groups=new Map()
 for(const {group,results} of rows){
   const parts=groups.get(group)??[0,0,0,0,0,0]
   for(const [i,tag] of [estimate,reference].entries()){
    const data=results[tag]
    parts[i*3]+=data[0].matches.length
    parts[i*3+1]+=data[1].matches.length
    parts[i*3+2]+=data[0].detected+data[0].reference
   }
   groups.set(group,parts)
 }
 const blocks=[...groups.values()],delta=[[],[]]
 for(let j=0;j<boots;j++){
   const sample=[0,0,0,0,0,0]
   for(let i=0;i<blocks.length;i++){
    const block=blocks[Math.floor(rng()*blocks.length)]
    for(let k=0;k<6;k++)sample[k]+=block[k]
   }
   for(let k=0;k<2;k++)delta[k].push(2*sample[k]/sample[2]-2*sample[3+k]/sample[5])
 }
 return {groups:blocks.length,boots,seed,delta:delta.map(d=>[quantile(d,.025),quantile(d,.975)])}
}
