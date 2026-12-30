import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {summary} from './boundaries-score.mjs'
import {roster,generate} from './dialogue.mjs'
import {pair,report,pool} from './metrics.mjs'
const [src,dest]=process.argv.slice(2)
const {fold,n,forecasts}=unseal(src)
const labels=roster(fold,n)
assert.equal(labels.length,forecasts.length)
const data=forecasts.map(({id,input,seconds,sets,lifts},i)=>{
 const {kind,seed}=labels[i]
 const {x,targets,cycles}=generate(seed,kind)
 assert.equal(sha(x),input)
 return {kind,group:seed,truth:targets,seconds,sets,lifts,cycles}
})
const result=summary(data,'before')
const comparisons={}
for(const key of Object.keys(data[0].sets)){
 const table={}
 for(const kind of new Set(data.map(r=>r.kind))){
    const rows=data.filter(r=>r.kind===kind)
    const score=win=>report(pool(rows.map(r=>pair(r.truth,r.sets[key],win))))
    const unrelated=rows.reduce((s,r)=>s+pair(r.cycles.filter(t=>r.truth.every(q=>Math.abs(t-q)>3)),r.sets[key],.7).matches.length,0)
    table[kind]={half:score(.5),three:score(3),unrelated}
 }
 comparisons[key]=table
 const m=result.measures[key]
 const details=key==='chapters'||key==='before'?Object.entries(table).map(([k,t])=>k+'='+t.half.hits+'/'+t.half.detected+'/'+t.half.reference).join(' '):''
 console.log(key,m.inner.half.hits,m.inner.half.detected,m.inner.half.reference,m.inner.half.f1.toFixed(5),m.inner.three.f1.toFixed(5),details)
}
seal(dest,{fold,n,forecast:sha(file(src)),...result,comparisons})
