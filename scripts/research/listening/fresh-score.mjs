/** Evaluate sealed per-recording forecasts after ALL model variants are
 * locked. No threshold selection, alignment or access to recordings here. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {manifest,groups} from './fresh-manifest.mjs'
import {unseal,seal,sha} from './inputs.mjs'
import {mean,ratio,continuity,completeBars,pair,report,pool,quantile} from './metrics.mjs'
import {modes} from './boundaries-score.mjs'
import {random} from './controls.mjs'

const [list,annotations,dest,...paths]=process.argv.slice(2)
assert.ok(dest&&paths.length)
const raw=file(list),spec=manifest(JSON.parse(raw)),units=groups(spec.rows)
const forecasts=paths.map(path=>{
 const {version,plan,predictions,subject,browser,driver,mode,calls}=unseal(path)
 assert.equal(plan,sha(raw))
 assert.deepEqual(calls,[]);assert.equal(version,1)
 assert.deepEqual(predictions.map(r=>r.id),spec.rows.map(r=>r.id))
 assert.ok(['hybrid','quick'].includes(mode))
 return {about:{browser,subject,driver,mode,forecast:sha(file(path))},predictions}
})
assert.ok(forecasts.every(x=>x.about.driver===forecasts[0].about.driver))
const fmt=(h,n,d)=>({hits:h,reference:n,detected:d,precision:ratio(h,d),recall:ratio(h,n),f1:ratio(2*h,n+d)})
function run(ref,y){
 const events={},frames={},other={}
 const d=ref.duration
 assert.ok(d>0&&Number.isFinite(d)&&Math.abs(y.duration-d)<=.003)
 const measure=(key,r,q,t)=>{events[key]=pair(r,q,t)}
 const times=a=>assert.ok(Array.isArray(a)&&a.every((t,i)=>Number.isFinite(t)&&t>=0&&t<=d&&(!i||a[i-1]<t)),'Expected sorted, unique seconds')
 const checkIntervals=rows=>{
  let end=0
  for(const [a,b] of rows){
    assert.ok(a>=end&&a<b&&b<=d)
    end=b
  }
 }
 for(const field of ['beats','downbeats','sections','salience'])if(ref[field])times(ref[field])
 if(ref.beats){
   for(const k of ['grid','heard'])if(y[k]){
     for(const ms of [30,70])measure(k+ms,ref.beats,y[k],ms/1000)
     other[k]=continuity(ref.beats,y[k])
   }
   if(ref.downbeats)other.complete=completeBars(ref.beats,ref.downbeats,y.grid,y.bars)
 }
 if(ref.downbeats)for(const ms of [30,70])measure('downbeats'+ms,ref.downbeats,y.bars,ms/1000)
 if(ref.sections){
   const refSets=modes(ref.sections,d)
   for(const [k,q] of Object.entries({ride:y.sections,form:y.chapters??y.sections,proposals:y.proposals})){
     if(!q)continue
     const est=modes(q,d)
     for(const field of Object.keys(est))for(const t of [.5,3])
       measure(k+'-'+field+'-'+t,refSets[field],est[field],t)
   }
 }
 if(ref.salience)for(const k of ['crests','releases','holds'])if(y[k])
   for(const dt of [.07,.15])measure(k+'-'+dt,ref.salience,y[k],dt)
 for(const [k,row] of Object.entries(ref.drums??{})){
   assert.ok(['kick','snare','cymbals'].includes(k))
   times(row)
   if(y.attacks)measure(k,row,y.attacks[k],.05)
 }
 for(const [k,rows] of Object.entries(ref.activity??{})){
   assert.ok(['vocals','piano','synth','strings','guitar','bass','kick','snare','cymbals'].includes(k))
   checkIntervals(rows)
   const pred=y.activity?.[k]
   if(!pred)continue
   let i=0,hit=0,n=0,u=0,loss=0,total=0
   for(let j=0;j<pred.score.length&&j/25<d;j++){
     while(i<rows.length&&rows[i][1]<=j/25)i++
     const z=+(i<rows.length&&rows[i][0]<=j/25)
     const p=pred.score[j]/255,v=+(pred.score[j]>=pred.threshold)
     n+=z;u+=v;hit+=z*v;loss+=(p-z)**2;total++
   }
   frames[k]={...fmt(hit,n,u),total,falsePositiveRate:ratio(u-hit,total-n),brier:ratio(loss,total),threshold:pred.threshold}
 }
 if(ref.lead&&y.tones){
   times(ref.lead.map(r=>r[0]))
   let v=0,p=0,h=0,raw=0,chroma=0,octaves=0
   for(const [t,hz] of ref.lead){
     assert.ok(Number.isFinite(hz)&&hz>=0&&t<d)
     const x=y.tones[Math.min(y.tones.length-1,Math.round(t*25))]
     v+=+(hz>0);p+=+(x>0)
     if(hz*x===0)continue
     h++
     const e=Math.abs(12*Math.log2(hz/x)),within=Math.abs(e-12*Math.round(e/12))<=.5
     raw+=+(e<=.5);chroma+=+within;octaves+=+(within&&e>.5)
   }
   const n=ref.lead.length
   other.lead={voicing:fmt(h,v,p),octaves,chroma:ratio(chroma,v),raw:ratio(raw,v),falseAlarm:ratio(p-h,n-v),overall:ratio(n-v-p+h+raw,n)}
 }
 for(const [name,index] of [['meters',y.meters],['roles',y.roles?.map(s=>[s.start,s.end,s.role])],
   ['chords',y.chords?.map((q,i)=>[i/5,(i+1)/5,q])]]){
   if(!index||!ref[name])continue
   checkIntervals(ref[name])
   let scored=0,correct=0,root=0
   for(const [a,b,value,den] of ref[name]){
     scored+=b-a
     if(name==='chords')assert.ok(Number.isInteger(value)&&value>=-1&&value<=23)
     if(name==='meters')assert.ok(Number.isInteger(value)&&value>=1&&Number.isInteger(den)&&den>=1)
     if(name==='roles')assert.ok(['intro','verse','pre-chorus','chorus','bridge','instrumental','outro','build','breakdown','drop'].includes(value))
     for(const [lo,hi,x,q] of index){
       const w=Math.max(0,Math.min(hi,b)-Math.max(lo,a))
       if(x===value&&den===q)correct+=w
       if(name==='chords'&&x%12===value%12)root+=w
     }
   }
   other[name]={scored,correct,accuracy:ratio(correct,scored),...(name==='chords'?{root:ratio(root,scored)}:{})}
 }
 return {events,frames,other}
}
function meanEvents(rows,key,j){
 const subset=rows.filter(r=>r.y[j].events?.[key]).map(r=>r.y[j].events[key])
 if(!subset.length)return null
 const per=subset.map(report)
 return {n:subset.length,...report(pool(subset)),macro:Object.fromEntries(['precision','recall','f1'].map(k=>[k,mean(per.map(m=>m[k]??0))]))}
}
// Bootstrap only complete paired cohorts, never isolated frames or taps.
function paired(rows,key,j){
 const sums=new Map()
 for(const r of rows){
   const a=r.y[0].events?.[key],b=r.y[j].events?.[key]
   if(!a||!b)continue
   const x=sums.get(r.group)??[0,0,0,0]
   x[0]+=2*a.matches.length;x[1]+=a.reference+a.detected;x[2]+=2*b.matches.length;x[3]+=b.reference+b.detected
   sums.set(r.group,x)
 }
 const blocks=[...sums.values()]
 if(blocks.length<10)return null
 const rng=random(827351),dist=[]
 for(let rep=0;rep<2000;rep++){
   const s=[0,0,0,0]
   for(let k=0;k<blocks.length;k++){
     const x=blocks[Math.floor(rng()*blocks.length)]
     for(let i=0;i<4;i++)s[i]+=x[i]
   }
   if(s[1]&&s[3])dist.push(s[2]/s[3]-s[0]/s[1])
 }
 return {units:blocks.length,samples:dist.length,delta:[quantile(dist,.025),quantile(dist,.975)]}
}
const rows=spec.rows.map((r,i)=>{
 const bytes=file(join(annotations,r.id+'.json'))
 assert.equal(sha(bytes),r.labels)
 const ref=JSON.parse(bytes)
 assert.equal(ref.version,1)
 const y=forecasts.map(({predictions})=>{
   const p=predictions[i]
   return p.failed?{failed:true}:{...run(ref,p),safety:p.safety,hybrid:p.hybrid,ms:p.ms}
 })
 return {id:r.id,source:r.source,group:units[i],y}
})
const cohorts={}
for(const source of new Set(rows.map(r=>r.source))){
 const block=rows.filter(r=>r.source===source)
 const keys=new Set(block.flatMap(r=>r.y.flatMap(v=>Object.keys(v.events??{}))))
 const cache={}
 for(const k of keys)cache[k]=forecasts.map((_,j)=>({summary:meanEvents(block,k,j),delta95:j?paired(block,k,j):null}))
 cohorts[source]={n:block.length,groups:new Set(block.map(r=>r.group)).size,
   failed:forecasts.map((_,j)=>block.filter(r=>r.y[j].failed).length),events:cache}
 console.log(source,block.length,'recordings',keys.size,'event comparisons')
}
for(const row of rows)for(const y of row.y)if(y.events)
  y.events=Object.fromEntries(Object.entries(y.events).map(([k,v])=>[k,report(v)]))
const reportOut={version:1,n:rows.length,status:rows.length?'scored':'unmeasured',
  variants:forecasts.map(f=>f.about),code:sha(file(new URL(import.meta.url))),cohorts,rows}
seal(dest,reportOut)
if(rows.some(r=>r.y.some(e=>e.failed)))process.exitCode=2
