/** Consolidate only counts, times, summary statistics and parameter digests.
 * Nothing under rows/traces (raw salience, frame classes or recording
 * features) is copied. Use a new private destination for every run. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {mean} from './metrics.mjs'

const [dir,registry,out,...groups]=process.argv.slice(2)
const plan=JSON.parse(file(registry)),selected=plan.release+'/chosen'
const result={
  format:'structural-comparison-2',decision:sha(file(registry)),selected,
  decoder:'frozen',
  signal:'Precomputed 12-class harmonic sequences, no waveform or reference beat access. Known previous aggregate on test and jazz.',
  groups:{dev:'McGill artist validation',test:'McGill held artist partition',jazz:'JAAH cross-source transfer'},
  conventions:{inner:'Strictly interior events',full:'Append 0 and end on both sides once',
    inset:'Exclude first and last 5 s on each side',dropPair:'Omit the first and last interior cut on both sides',
    match:'Within 0.5 or 3 s inclusive, maximize one-to-one pairs then minimize absolute time error',
    macro:'Mean across all tracks including empty as zero',
    intervals:'2000 paired resamples by artist, percentile estimates of pooled F1 differences versus frozen',
    trackFields:['hits','predicted','reference'],axis:['0.5s','3s'],
    timing:'Uncontrolled concurrent diagnostics in ms, exclude from performance decision'},
  evaluation:{}
}
for(const group of groups){
 const path=join(dir,'chosen-'+group+'.json')
 const score=join(dir,'chosen-'+group+'-score.json')
 const raw=unseal(path),f=unseal(score)
 assert.equal(f.predictions,sha(file(path)))
 assert.equal(f.lineage.registry,result.decision)
 assert.equal(f.group,group)
 assert.equal(f.tracks.length,raw.rows.length)
 const keep=['frozen','adaptive','coherent','hdesc24/chosen','htcn24/chosen',selected]
 const counts=f.tracks.map(({id,seconds,by})=>({id,seconds,
   by:Object.fromEntries(keep.map(k=>[k,by[k]]))}))
 for(const key of keep)for(const mode of ['inner','full','inset','dropPair']){
    for(const [w,label] of ['half','three'].entries()){
       const v=counts.map(r=>r.by[key][mode][w])
       const stats=f.measures[key][mode][label]
       const all=v.reduce((r,a)=>r.map((q,j)=>q+a[j]),[0,0,0])
       assert.deepEqual(all,[stats.hits,stats.detected,stats.reference])
       const fn=([t,n,m])=>2*t/Math.max(1,n+m)
       assert.ok(Math.abs(mean(v.map(fn))-stats.macro.f1)<1e-10)
    }
 }
 const profiles={}
 for(const [name,r] of Object.entries(f.profiles))profiles[name]={reliability:r.frames,roles:r.roles}
 const sources={input:f.lineage.input,control:f.lineage.control,recordedPredictions:f.predictions,score:sha(file(score)),
     audit:f.auditHash,references:f.references,predictionScripts:f.lineage.code,gradingScripts:f.code}
 result.evaluation[group]={n:counts.length,clockOffset:raw.offset,rate:raw.rate,sources,metadata:f.lineage.metadata,
   scores:f.measures,tracks:counts,profiles,cost:f.cost,audited:f.audit}
 for(const [mode,table] of [['all',f.measures],['identity check',f.audit.measures]]){
    const pre=table.frozen.inner,post=table[selected].inner
    console.log(group,mode,...[pre.half,post.half,pre.three,post.three].map(a=>(100*a.f1).toFixed(2)),post.half.wins,post.half.losses)
 }
}
seal(out,result)
