/** Preserve the distinction between analysis launch markers, a verified
 * course and a human response on the 72 independent laboratory mixtures. */
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {unseal,seal,sha} from './inputs.mjs'
import {roster} from './dialogue.mjs'
import {pair} from './metrics.mjs'
const [first,second,scored,dest]=process.argv.slice(2)
const before=unseal(first),after=unseal(second),results=unseal(scored)
const digest=path=>sha(file(path))
assert.equal(after.input,digest(first))
assert.equal(results.forecast,digest(second))
assert.equal(after.fold,'reserve')
assert.equal(after.n,8)
const cases=roster(after.fold,after.n)
assert.equal(before.rows.length,cases.length)
assert.equal(after.forecasts.length,cases.length)
assert.equal(results.tracks.length,cases.length)
const same = (v,w)=>Number(JSON.stringify(v)===JSON.stringify(w))
const rows=cases.map(({kind},i)=>{
    const row=after.forecasts[i],a=before.rows[i],m=row.motion
    assert.equal(a.id,row.id)
    assert.equal(a.input,row.input)
    assert.deepEqual(a.lifts,row.beforeLifts)
    assert.deepEqual(a.sections,row.sets.before)
    assert.ok(m.checked&&Number.isFinite(m.checked.crossings))
    const negative=kind==='stationary'||kind==='level'
    const matched=pair(row.beforeLifts,row.lifts,.5).matches.length
    return {i,kind,negative,seconds:row.seconds,beforeProposals:a.lifts.length,
      verifiedLaunches:row.lifts.length,matched,unchanged:same(row.beforeLifts,row.lifts),
      rejected:m.suppressed.length,attempts:m.attempts,smoothing:m.smoothing,fallback:m.fallback,
      crossings:m.checked.crossings,misses:m.checked.misses,landings:m.checked.landings,
      opportunities:m.checked.opportunities,plannedReleases:m.releases}
})
const groups={}
for(const condition of ['all','negative',...new Set(cases.map(s=>s.kind))]){
 const part=rows.filter(t=>condition==='all'||(condition==='negative'?t.negative:t.kind===condition))
 const sums={}
 for(const k of ['seconds','beforeProposals','verifiedLaunches','matched','unchanged','rejected',
    'attempts','crossings','misses','landings','opportunities','plannedReleases']){
    assert.ok(part.every(t=>Number.isFinite(t[k])))
    sums[k]=part.reduce((s,t)=>s+t[k],0)
 }
 groups[condition]={n:part.length,...sums,smoothed:part.filter(t=>t.smoothing>0).length,
       fallback:part.filter(t=>t.fallback).length,repeat:part.filter(t=>t.attempts>1).length}
}
seal(dest,{forecast:digest(second),grade:digest(scored),frozen:digest(first),script:digest(new URL(import.meta.url)),
          before:before.code,after:after.code,groups,rows})
console.log(groups.all,groups.negative)
