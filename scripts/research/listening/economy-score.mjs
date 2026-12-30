/** Aggregate cold and repeat imports separately. Subtract the measured
 * idle renderer-group footprint once per profile, before its first read.
 * JS heap and Linux proportional RSS estimates are separate metrics. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {quantile,mean} from './metrics.mjs'

const total=a=>a.reduce((n,x)=>n+x,0)
const rss=x=>x===undefined?null:x/1024
function flat(t,initial){
 const {observation:v,ram,cpu}=t
 const m=v.marks
 const network=v.workers.filter(w=>w.type==='network')
 const positive=(a,b)=>a==null||b==null?null:a-b
 const result={
   ...v.stages,decodeFile:m.decode,assetMix:positive(m.network,m.decode),position:positive(m.mixed,m.mix),
   pool:positive(network.length?Math.max(...network.map(w=>w.stopped)):null,m.network),
   workers:network.length,kernelInit:total(network.flatMap(w=>w.init??[])),
   kernelInference:total(network.flatMap(w=>w.eval??[])),windows:total(network.map(w=>w.calls)),
   analysis:m.ready-m.decode,control:m.control,postReady:m.control-m.ready,paint:m.nextPaint,
   factor:(m.ready-m.decode)/(1000*v.duration),elapsed:v.ended,
   rendererCPU:total(cpu.filter(q=>q.type==='renderer').map(q=>q.ms)),
   gap:v.frames.worst,stalls:v.frames.stalls,slowFrames:v.frames.slow,frames:v.frames.n,
   blocked:v.frames.blocked,worstTask:v.frames.task,processSamples:ram.captures,samplingGap:ram.gap,
   sampledHeap:v.memory.maxHeap/1048576,playback:v.samples*v.channels*4/1048576
 }
 for(const [k,q] of Object.entries(ram.peak.renderer)){
   result[k]=rss(q)
   result[k+'Increment']=rss(q-initial.renderer[k])
 }
 result.allRSS=rss(ram.peak.all.rss)
 result.allIncrement=rss(ram.peak.all.rss-initial.all.rss)
 return result
}
function stats(v){
 const a=v.filter(Number.isFinite)
 if(!a.length)return null
 return {n:a.length,median:quantile(a),p95:a.length>=20?quantile(a,.95):null,mean:mean(a),min:Math.min(...a),max:Math.max(...a)}
}
export function summary(observations){
 return Object.fromEntries([...new Set(observations.flatMap(r=>Object.keys(r)))].map(k=>[k,stats(observations.map(r=>r[k]))]))
}
export function verify(rows,mode){
 const ids=[]
 const flags=[]
 let progress=0
 for(const {observation:r,flags:f} of rows){
   assert.equal(r.slipped,0)
   assert.ok(r.workers.every(w=>w.stopped>=0))
   assert.equal(r.progress.back,0)
   if(r.progress.n>0)progress++
   if(f.abort){
     assert.ok(r.aborted,JSON.stringify(f))
     assert.ok(r.cancel&&r.cancel.ack>=0)
     flags.push(r.cancel)
     continue
   }
   if(mode==='limit'){
     assert.ok(!r.chart&&r.error?.includes('shorter'))
     continue
   }
   assert.equal(r.error,undefined)
   const fallback=!!f.quick||['wasm','weights','workers'].includes(f.lock)
   assert.equal(r.chart.neural,!fallback)
   if(f.lock==='weights')assert.ok(r.corrupt>0)
   if(f.lock&&f.lock!=='stale')assert.equal(r.chart.notice,true)
   if(!fallback&&r.chart.details)assert.ok(r.chart.details==='shared'&&r.chart.parts==='temporal'&&r.chart.story==='context')
   ids.push([+fallback,r.chart.identity])
 }
 const digest=[]
 for(const k of [0,1]){
   const seen=new Set(ids.filter(q=>q[0]===k).map(q=>q[1]))
   assert.ok(seen.size<=1,'Different course on replay')
   digest.push([...seen][0]??null)
 }
 return {digest,progress,cancellations:flags}
}
export function pool(dirs){
 const sources=[],inputs={},list={}
 for(const dir of dirs){
  for(const name of ls(dir).filter(n=>/^(control|candidate)-\d+\.json$/.test(n)).sort()){
   const path=join(dir,name),q=unseal(path)
   const {meta:m,device,rows}=q
   const ref=m.identity
   inputs[ref]=m.bytes
   const key=ref.slice(0,12)+'-'+device+'-'+m.mode
   const group=list[key]??={}
   const id=m.side,init=rows[0].ram.first
   const control=group[id]??={records:[],bundle:m.bundle,seconds:rows[0].observation.duration}
   assert.equal(control.bundle,m.bundle,'Separate revisions before profiling')
   const proof=verify(rows,m.mode)
   const measured=rows.filter(v=>v.observation.marks.control).map(v=>({cold:v.cold,...flat(v,init)}))
   control.records.push({setup:q.setup,measured,proof,memory:{init,cleanup:q.cleanup}})
   sources.push({telemetry:sha(file(path)),meta:m,info:q.info,version:q.version})
  }
 }
 for(const [name,group] of Object.entries(list)){
   for(const [tag,q] of Object.entries(group)){
     assert.ok(new Set(q.records.map(t=>JSON.stringify(t.proof.digest))).size<=1)
     q.load=stats(q.records.map(t=>t.setup))
     q.retry=q.records.flatMap(t=>t.proof.cancellations)
     const all=q.records.flatMap(r=>r.measured)
     q.cold=summary(all.filter(r=>r.cold))
     q.repeat=summary(all.filter(r=>!r.cold))
     console.log(name,tag,'cold',q.cold.control?.n,q.cold.control?.median,q.cold.privateIncrement?.median,
       'repeat',q.repeat.control?.n,q.repeat.control?.median,q.repeat.privateIncrement?.median)
   }
   if(group.candidate&&group.control)for(const mode of ['cold','repeat']){
     const a=group.control[mode],b=group.candidate[mode]
     const ratios={}
     for(const k of ['analysis','control','paint','rendererCPU','privateIncrement','pssIncrement','rssIncrement','allIncrement'])
       if(a[k]?.median>0&&b[k])ratios[k]=b[k].median/a[k].median
     if(Object.keys(ratios).length){group[mode+'Ratio']=ratios;console.log(mode,ratios)}
   }
 }
 return {sources,inputs,list}
}
if(import.meta.main){
 const [dest,...dirs]=process.argv.slice(2)
 assert.ok(dirs.length)
 seal(dest,{script:sha(file(new URL(import.meta.url))),...pool(dirs)})
}
