/** Score arbitrary cardinality with the original 25 Hz matching rule. */
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from './inputs.mjs'
import {quantile,pair} from './metrics.mjs'
const [results,root,dest]=process.argv.slice(2)
const {results:rows,inputs,...version}=unseal(results)
const truth={},records=[]
const totals={}
for(const row of rows){
 const {id,src,frames,pitches,pcm,ms}=row
 const {refs,proof}=truth[src]??=unseal(join(root,src+'-truth.json'))
 const {labels,time}=refs[id]
 assert.equal(frames,labels.length)
 assert.equal(pcm,unseal(join(root,src,'index.json')).rows[id].pcm)
 const score=totals[src]??={entries:0,pred:0,ref:0,hits:0,s:0,costs:[]}
 const stats={ref:0,pred:0,hits:0}
 for(let f=3;f<frames&&f/25<time-.12;f++){
   const ref=labels[f].filter(x=>x>0).sort((a,b)=>a-b)
   const check=pair(ref,pitches[f],.5)
   stats.ref+=check.reference;stats.pred+=check.detected;stats.hits+=check.matches.length
 }
 for(const k of Object.keys(stats))score[k]+=stats[k]
 records.push({id,src,proof,...stats,ms,front:row.front})
 score.entries++;score.s+=time;score.costs.push(ms)
}
for(const [key,a] of Object.entries(totals)){
 a.p=a.hits/a.pred;a.r=a.hits/a.ref;a.f1=2*a.hits/(a.ref+a.pred)
 a.rtf=a.costs.reduce((x,y)=>x+y,0)/a.s/1e3
 a.median=quantile(a.costs);delete a.costs
 console.log(key,a.entries,a.p.toFixed(4),a.r.toFixed(4),a.f1.toFixed(4),a.rtf.toFixed(4))
}
seal(dest,{version,inputs,predictions:sha(file(results)),totals,records})
