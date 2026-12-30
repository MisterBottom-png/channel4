/** Duration, onset, ownership and handover tests. All refer to the raw
 * sources of the controlled mixtures. Thresholds were fitted independently
 * of these inputs. Never turn a vocal proxy into a scored phrase label. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {seal,sha,unseal} from './inputs.mjs'
import {pair,pool,report,mean,ratio,quantile} from './metrics.mjs'
import {instruments} from '../../../src/music/parts.ts'
const [path,forecast,dest]=process.argv.slice(2)
const {input,frames:n,hz,options,forecasts}=unseal(forecast)
const lab=join(path,'labels.json')
const {source,labels,rows,power}=unseal(lab)
const targets=file(join(path,'targets.bin')),shares=file(join(path,'power.bin'))
assert.equal(sha(targets),labels.sha)
assert.equal(sha(shares),power.sha)
assert.equal(source,input)
assert.equal(hz,25)
assert.equal(n*rows.length*44,targets.length)
assert.equal(n*rows.length*8,shares.length)
function spans(active){
 const out=[]
 for(let a=0;a<active.length;){
   if(!active[a]){a++;continue}
   let end=a,next=a
   while(next<active.length&&next<=end+4){
     if(active[next])end=next
     next++
   }
   if(end-a+1>=3)out.push([a/hz,(end+1)/hz])
   a=next
 }
 return out
}
function dominant(power,start=0,end=n){
 const rank=Array.from({length:8},(_,k)=>{
    let sum=0
    for(let i=start;i<end;i++)sum+=power[i*8+k]**2
    return {k,sum}
 }).sort((a,b)=>b.sum-a.sum)
 return rank[0].k<5&&rank[0].sum>0&&rank[0].sum>=1.20*rank[1].sum?rank[0].k:-1
}
function transition(a,k1,k2){
 // Change of dominant part at the least costly binary split.
 let total=0,best=-Infinity,at=-1
 for(let f=0;f<n;f++){
   total+=a[f*8+k1]**2-a[f*8+k2]**2
   if(total>best){best=total;at=f+1}
 }
 return at/hz
}
const y=rows.map(({kind},i)=>{
 const e=shares.subarray(n*8*i,n*8*(i+1))
 const ref=Array.from({length:6},(_,k)=>spans(Array.from({length:n},(_,f)=>targets[(i*n+f)*44+k]===1)))
 const all=dominant(e),a=dominant(e,0,n/2),b=dominant(e,n/2,n)
 const hand=a>=0&&b>=0&&a!==b?[a,b,transition(e,a,b)]:null
 return {e,ref,all,a,b,hand,kind}
})
function mergeCounts(counts){
 const [hits,reference,detected]=[0,1,2].map(j=>counts.reduce((s,c)=>s+c[j],0))
 return {hits,reference,detected,precision:ratio(hits,detected),recall:ratio(hits,reference),f1:ratio(2*hits,reference+detected)}
}
const stats={}
for(const [id,p] of Object.entries(forecasts)){
 assert.equal(p.length,y.length)
 const categories=Array.from({length:6},(_,k)=>{
   const pairs=[[],[],[]],frames=[],spans=[],names=[],duration=[],audible=[],salience=[]
   let err=0,sq=0,all=0
   for(const [i,t] of y.entries()){
     const ref=t.ref[k],v=p[i],pred=v.entries.filter(([j])=>j===k)
     const on=ref.map(r=>r[0]),point=pred.map(r=>r[2]).sort((a,b)=>a-b)
     const strong=pred.filter(r=>r[4]).map(r=>r[2]).sort((a,b)=>a-b)
     names.push(pair(on,strong,.12))
     for(const [j,w] of [.05,.12,.25].entries())pairs[j].push(pair(on,point,w))
     const hold=Buffer.from(v.hold,'base64'),presence=Buffer.from(v.presence,'base64'),prob=Buffer.from(v.strong,'base64')
     const cut=options[id].thresholds[k]
     let inside=0,given=0,hits=0,literal=0,active=0,overlap=0
     for(let f=0;f<n;f++){
       const actual=ref.some(([a,b])=>f/hz>=a&&f/hz<b)
       const called=hold[k*n+f]>=.70*cut
       const present=presence[k*n+f]>=cut
       const admitted=pred.some(r=>r[1]<=f/hz&&r[3]>f/hz)
       inside+=+actual;given+=+called;hits+=+(called&&actual)
       literal+=+present;active+=+admitted;overlap+=+(actual&&admitted)
       const diff=(prob[k*n+f]-t.e[f*8+k])/255
       all++;err+=Math.abs(diff);sq+=diff*diff
       if(actual)salience.push(Math.abs(diff))
     }
     frames.push([hits,inside,given])
     spans.push([overlap,inside,active])
     if(inside||given||literal){
       duration.push((given-inside)/hz)
       audible.push(Math.abs(literal-inside)/hz)
     }
   }
   return {name:instruments[k],frames,pairs,spans,names,duration,audible,salience,sq,err,all}
 })
 function combine(sets){
   const spans=sets.flatMap(s=>s.spans)
   const timing=sets[0].pairs.map((_,j)=>report(pool(sets.flatMap(s=>s.pairs[j]))))
   const durations=sets.flatMap(s=>s.duration)
   const ms=mergeCounts(sets.flatMap(s=>s.frames))
   const sums=k=>sets.reduce((a,b)=>a+b[k],0)
   return {timing,named120:report(pool(sets.flatMap(s=>s.names))),sustain:ms,span:mergeCounts(spans),
     durationSigned:mean(durations),durationMAE:mean(durations.map(Math.abs)),medianAbs:quantile(durations.map(Math.abs)),
     rawDurationMAE:mean(sets.flatMap(s=>s.audible)),salience:{mae:sums('err')/sums('all'),rmse:Math.sqrt(sums('sq')/sums('all')),
        positiveMAE:mean(sets.flatMap(s=>s.salience))}}
 }
 const owners=[],handovers=[],half=[]
 const conf=Array.from({length:5},()=>Array(6).fill(0))
 const delays=[]
 const detail=y.map(({all,a,b,hand,kind},i)=>{
   const v=p[i],guess=v.leaders[0]
   if(all>=0){
     owners.push([+(all===guess),1,+(guess>=0)])
     conf[all][guess>=0&&guess<5?guess:5]++
   }
   for(const [j,x] of [a,b].entries())if(x>=0)half.push([+(x===v.leaders[j+1]),1,+(v.leaders[j+1]>=0)])
   const names=v.handovers.filter(h=>h[0]>=0&&h[1]>=0)
   const match=hand?names.filter(([k,l])=>k===hand[0]&&l===hand[1]).map(h=>h[2]-hand[2]).sort((a,b)=>Math.abs(a)-Math.abs(b)):[]
   if(a>=0&&b>=0)handovers.push([+(Math.abs(match[0]??10)<=.50),+!!hand,names.length])
   if(match.length)delays.push(match[0])
   const counts=categories.slice(0,5).map(c=>c.pairs[1][i])
   const m=pool(counts)
   return {kind,owner:all,estimate:guess,a,b,expectedTransition:!!hand,anyCorrect:match.length>0,n:names.length,
     onsets120:[m.matches.length,m.reference,m.detected]}
 })
 const all=combine(categories.slice(0,5))
 const byFamily=Object.fromEntries(categories.map(c=>[c.name,combine([c])]))
 const owner=mergeCounts(owners),change=mergeCounts(handovers),halves=mergeCounts(half)
 stats[id]={all,byFamily,owner,halves,unknown:owner.reference-owner.detected,excluded:y.length-owner.reference,conf,
   handovers:{...change,total:handovers.length,identities:delays.length,medianError:quantile(delays)},
   series:detail}
 console.log(id,all.timing.map(a=>a.f1),all.sustain.f1,all.durationMAE,all.salience.mae,owner,change)
}
seal(dest,{forecast:sha(file(forecast)),code:sha(file(new URL(import.meta.url))),labels:sha(file(lab)),stats})
