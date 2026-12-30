import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from './inputs.mjs'
import {family,familyScore} from './form-measures.mjs'
import {mean,quantile} from './metrics.mjs'
import {families} from '../../../src/music/association.ts'
const [src,prior,ref,dest,...cuts]=process.argv.slice(2)
const {key,group,result,prior:hash,...code}=unseal(src)
const {rows}=unseal(prior)
assert.equal(hash,sha(file(prior)))
const references=unseal(ref)
assert.equal(references.length,rows.length)
const metrics=[]
for(const cut of cuts.map(Number)){
 const tracks=[]
 for(const [i,row] of result.entries()){
  assert.equal(row.id,references[i].id);assert.equal(row.id,rows[i].id)
  const {seconds,labels}=rows[i]
  const {series}=labels[key]
  const {family:ids}=families(series.length,row.scores,cut)
  const seq=series.map((s,j)=>({...s,family:ids[j]}))
  const score=family(references[i].pieces,seq,seconds)
  tracks.push(familyScore(score))
 }
 const sum=k=>tracks.reduce((s,r)=>s+r[k],0)
 const aggregate=familyScore({correct:sum('tp'),similar:sum('detected'),actual:sum('reference'),total:sum('pairs')})
 metrics.push({cut,aggregate,macro:mean(tracks.map(r=>r.f1??0)),tracks})
 console.log(key,group,cut,...['precision','recall','f1'].map(k=>aggregate[k].toFixed(4)))
}
seal(dest,{key,group,code,predictions:sha(file(src)),prior:hash,scorer:sha(file('scripts/research/listening/family-score.mjs')),
 medianMs:quantile(result.map(r=>r.ms)),metrics})
