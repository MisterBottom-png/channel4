import {readFileSync as file,writeFileSync as save,existsSync as exists} from 'node:fs'
import {resolve} from 'node:path'
const dir=resolve(process.argv[2]||'.')
const stages=process.argv[3]?process.argv.slice(3):['before','bands','vents','route','depth','final']
const regions=['sky','mountains','islands','floating']
const summary={method:'Same six verified local release charts. Identical chart times, controller, resolution and GL settings across stages. Untimed camera warmup, seven frames starting at 14.063s in each aspect. Counts include auxiliary passes. The frame timer includes synchronous single-pixel GPU readback. World load includes Ride and first scene construction with renderer submits disabled. Memory is GC heap plus separately reported CPU geometry buffer bytes. No native device or VRAM measurements. Region masks use shader alpha for visible opaque pixels. RGB luminance uses Rec.709 weights on display values. Delta is signed percentage points of full scale from zero to maximum on common pixels. Relative change uses mean low as denominator. Outline change is XOR divided by union. Means give equal weight to all visible samples. Missing regions have null results.', stages:{}}
const average=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null
const median=v=>{let a=v.slice().sort((x,y)=>x-y);return average(a.slice((a.length-1)>>1,(a.length>>1)+1))}
const dec=(x,n=2)=>Number.isFinite(x)?+x.toFixed(n):null
const round=x=>dec(x,0)
const pairs=(v,fn)=>Object.fromEntries(v.map(k=>[k,fn(k)]))
function summarize(rows){
 let out={loadMs:round(median(rows.map(r=>r.init))),firstDrawMs:round(median(rows.map(r=>r.cold)))}
 for(const key of ['desktop','phone']){
   const frames=rows.flatMap(r=>r[key])
   const num=k=>median(frames.map(f=>f[k]))
   out[key]={size:[frames[0].w,frames[0].h],ms:dec(num('elapsed')),submitMs:dec(num('submit')),calls:round(num('calls')),triangles:round(num('triangles')),points:round(num('points')),heapMiB:dec(median(rows.map(r=>r[key+'Memory'].heapMB))),geometryMiB:dec(median(rows.map(r=>r[key+'Memory'].geometryMB)))}
 }
 const metrics=rows.flatMap(row=>row.levels.map(f=>f.regions))
 out.light=pairs(regions,k=>{
   const samples=metrics.map(m=>m[k]).filter(q=>q?.count>0)
   return {n:samples.length,pp:samples.length?dec(100*average(samples.map(r=>r.high-r.low)),3):null,relative:dec(average(samples.map(r=>r.meanDelta))),outline:dec(average(samples.map(r=>r.outline)))}
 })
 return out
}
for(const label of stages){
 const path=resolve(dir,label,'scenes.json')
 if(!exists(path))continue
 const {info,songs}=JSON.parse(file(path))
 summary.renderer=info
 const rows=Object.values(songs)
 const all=summarize(rows)
 const report=summary.stages[label]={...all,songs:pairs(Object.keys(songs),id=>{
  const r=songs[id]
  return {name:r.name,coast:r.kind,landmarks:r.landmarks,seconds:dec(r.seconds),verified:r.checked.misses===0,
    ...summarize([r]),samples:r.levels.map(f=>({time:dec(f.time),...pairs(regions,k=>{
     const v=f.regions[k]
     return v?.count?{pixels:v.count,zero:dec(v.low*100,3),max:dec(v.high*100,3),pp:dec((v.high-v.low)*100,3),relative:dec(v.meanDelta),outline:dec(v.outline)}:null
    })}))}
 })}
 console.log(label,rows.length,all.loadMs,...['desktop','phone'].map(k=>[all[k].ms,all[k].calls,all[k].triangles,all[k].geometryMiB].join('/')),...regions.map(k=>all.light[k].pp))
 if(process.argv.includes(label))for(const [id,m] of Object.entries(report.songs))console.log('  ',id,m.loadMs,m.desktop.ms,...regions.map(k=>m.light[k].pp))
}
save(resolve(dir,'scenes-summary.json'),JSON.stringify(summary,null,2)+'\n')
