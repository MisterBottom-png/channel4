/** Prediction-only diagnostics use this file too. No file or annotation access.
 * All event arrays are sorted seconds. Never correct the offset from a label. */
export function pair(truth,est,tolerance){
  const valid=a=>a.every((t,i)=>Number.isFinite(t)&&(!i||t>=a[i-1]))
  if(!valid(truth)||!valid(est)||!(tolerance>=0))throw Error('Invalid event times')
  // Sparse monotone matching. A Fenwick prefix stores the longest chain
  // with minimum sum of absolute errors ending at an earlier prediction.
  const n=est.length,t=Array(n+1),empty={count:0,cost:0}
  const best=(a,b)=>!b||a.count>b.count||a.count===b.count&&a.cost<=b.cost?a:b
  function lookup(k){
    let r=empty
    for(;k>0;k-=k&-k)r=best(r,t[k])
    return r
  }
  for(let i=0,lo=0,hi=0;i<truth.length;i++){
    const a=truth[i],d=tolerance+1e-7
    while(lo<n&&est[lo]<a-d)lo++
    hi=Math.max(hi,lo)
    while(hi<n&&est[hi]<=a+d)hi++
    // Reverse iteration prevents one reference matching twice.
    for(let j=hi-1;j>=lo;j--){
      const prev=lookup(j)
      const r={i,j,count:prev.count+1,cost:prev.cost+Math.abs(a-est[j]),prev}
      for(let k=j+1;k<=n;k+=k&-k)t[k]=best(r,t[k])
    }
  }
  const matches=[]
  for(let r=lookup(n);r.count;r=r.prev)matches.push({i:r.i,j:r.j,reference:truth[r.i],detected:est[r.j],error:est[r.j]-truth[r.i]})
  return {reference:truth.length,detected:n,matches:matches.reverse()}
}
export const pool=rows=>({reference:rows.reduce((s,r)=>s+r.reference,0),detected:rows.reduce((s,r)=>s+r.detected,0),matches:rows.flatMap(r=>r.matches)})
export const mean=arr=>arr.length?arr.reduce((s,x)=>s+x,0)/arr.length:null
export function quantile(arr,p=.5){
  if(!arr.length)return null
  const sorted=arr.slice().sort((a,b)=>a-b),k=(sorted.length-1)*p,i=Math.floor(k)
  return sorted[i]+(k-i)*(sorted[Math.ceil(k)]-sorted[i])
}
export const ratio=(n,d)=>d?n/d:null
export function report({matches,reference,detected}){
  const hits=matches.length,signed=matches.map(m=>m.error*1000),abs=signed.map(Math.abs)
  return {hits,reference,detected,missed:reference-hits,extra:detected-hits,precision:ratio(hits,detected),
    recall:ratio(hits,reference),f1:ratio(2*hits,reference+detected),medianMs:quantile(signed),
    medianAbsMs:quantile(abs),meanAbsMs:mean(abs),p95AbsMs:hits>=20?quantile(abs,.95):null}
}
export const compare=(ref,est,dt=.07)=>report(pair(ref,est,dt))
export function nearest(a,x){
  let l=0,h=a.length
  while(l<h){const mid=(l+h)>>>1;if(a[mid]<x)l=mid+1;else h=mid}
  return l===a.length||l>0&&x-a[l-1]<=a[l]-x?l-1:l
}
// Continuity under the five reference clocks of mir_eval 0.8.2.
// The explicit bounds are set by the task, no extra five-second trim.
export function continuity(ref,est){
  const middle=ref.slice(1).map((t,i)=>(t+ref[i])/2)
  const double=ref.flatMap((t,i)=>i<middle.length?[t,middle[i]]:[t])
  const variants=[ref,middle,double,ref.filter((_,i)=>!(i%2)),ref.filter((_,i)=>i%2)]
  const levels=variants.map(g=>{
    if(g.length<2||ref.length<2||est.length<2)return [0,0]
    const len=Math.max(g.length,est.length)
    let run=0,total=0,longest=0,used=-1
    for(let j=0;j<est.length;j++){
      const i=nearest(g,est[j]),forward=i===0||j===0
      const r=forward&&i+1<g.length?i+1:i
      const e=forward&&j+1<est.length?j+1:j
      const period=g[r]-g[r-1],spacing=est[e]-est[e-1]
      const ok=period>0&&used!==i&&Math.abs(est[j]-g[i])/period<.175&&Math.abs(1-spacing/period)<.175
      if(ok){run++;total++;longest=Math.max(longest,run);used=i}
      else run=0
    }
    return [longest/len,total/len]
  })
  return {CMLc:levels[0][0],CMLt:levels[0][1],AMLc:Math.max(...levels.map(r=>r[0])),AMLt:Math.max(...levels.map(r=>r[1]))}
}
export function localErrors(ref,est){
  // Classify each reference interval with the median of up to three
  // estimated periods near its midpoint. Ignore >2.5 s annotation holes.
  let wrongRate=0,wrongPhase=0,missing=0,seconds=0,state=1,switches=0,candidate=1,n=0
  for(let i=1;i<ref.length;i++){
    const start=ref[i-1],step=ref[i]-start
    if(step>2.5||step<=0)continue
    seconds+=step
    const j=nearest(est,start),k=nearest(est,start+step/2)
    if(j<0||Math.abs(est[j]-start)>step*1.25||est.length<2){missing+=step;continue}
    const spans=[]
    for(let q=Math.max(1,k-1);q<=Math.min(est.length-1,k+1);q++)spans.push(est[q]-est[q-1])
    const level=quantile(spans)/step
    const a=level>1.3?2:level<.76?.5:1
    if(a!==1)wrongRate+=step
    else if(Math.abs(est[j]-start)>.175*step)wrongPhase+=step
    if(candidate!==a){candidate=a;n=0}
    if(++n===4&&state!==a){if(i>4)switches++;state=a}
  }
  return {seconds,wrongRate,wrongPhase,missing,switches,perMinute:ratio(60*switches,seconds)}
}
export function completeBars(beats,bars,est,barEst){
  const b=pair(beats,est,.07),d=pair(bars,barEst,.07)
  const bi=new Map(b.matches.map(m=>[m.i,m.j])),di=new Map(d.matches.map(m=>[m.i,m.j]))
  let complete=0,anchors=0,similar=0,available=0
  for(let i=1;i<bars.length;i++){
    const begin=bars[i-1],end=bars[i],a=di.get(i-1),z=di.get(i)
    const members=beats.map((v,k)=>v>=begin-1e-5&&v<end-1e-5?k:-1).filter(k=>k>=0)
    if(!members.length)continue
    available++
    if(a===undefined||z!==a+1)continue
    anchors++
    const hits=est.map((v,k)=>v>=barEst[a]-.001&&v<barEst[z]-.001?k:-1).filter(k=>k>=0)
    if(hits.length===members.length&&members.every((v,k)=>bi.get(v)===hits[k]))complete++
    if([1,2,.5].includes(hits.length/members.length))similar++
  }
  return {available,anchors,similar,complete}
}
export function boundaries(truth,est,length,trim=0){
  const inside=v=>v>trim&&v<length-trim
  const a=truth.filter(inside),b=est.filter(inside)
  return {strict:compare(a,b,.5),broad:compare(a,b,3),excess:b.length-a.length}
}
export function labelAgreement(truth,estimated){
  if(truth.length!==estimated.length)throw Error('Unequal durations')
  const labels=[...new Set(truth)],correct=truth.filter((a,i)=>estimated[i]===a).length
  const rows=labels.map(label=>{
    let n=0,k=0,tp=0
    for(let i=0;i<truth.length;i++){
      n+=Number(truth[i]===label);k+=Number(estimated[i]===label);tp+=Number(truth[i]===label&&estimated[i]===label)
    }
    return {label,hits:tp,reference:n,detected:k,f1:ratio(2*tp,n+k)}
  })
  return {correct,total:truth.length,accuracy:ratio(correct,truth.length),classes:rows,macro:mean(rows.map(r=>r.f1))}
}
export function motifPairs(truth,est){
  let hits=0,expected=0,found=0
  for(let i=0;i<truth.length;i++)for(let j=0;j<i;j++){
    const a=truth[i]===truth[j]&&truth[i]!=null,b=est[i]===est[j]&&est[i]!=null
    hits+=Number(a&&b);expected+=Number(a);found+=Number(b)
  }
  return {hits,expected,found,precision:ratio(hits,found),recall:ratio(hits,expected),f1:ratio(2*hits,expected+found)}
}
export function planVariety(peaks){
  const dx=peaks.slice(1).map((v,i)=>v-peaks[i])
  return {count:dx.length,maximumGap:Math.max(0,...dx),intervalCv:dx.length?Math.sqrt(mean(dx.map(x=>x*x))-mean(dx)**2)/mean(dx):null,
    nearRepeats:dx.slice(1).filter((x,i)=>Math.abs(x-dx[i])<.08).length}
}
export const json=(obj,indent=0)=>JSON.stringify(obj,(_,x)=>typeof x==='number'?+x.toFixed(7):x,indent)
