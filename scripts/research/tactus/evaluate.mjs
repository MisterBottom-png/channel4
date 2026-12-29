/** Blinded transfer evaluation in score quarter-note units only. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { digest } from '../../benchmark-bundle.mjs'
import { pair,combine,summary } from '../../score.mjs'
import { playability,sum,quantile } from '../../statistics.mjs'
const [truth,previous,initial,trial,dest,final]=process.argv.slice(2)
const hash=digest(file(truth))
assert.equal(hash,'8c779d91bfd026991f7bc334b497b48e27b80d67582e289f4f1ccabf039d820e')
const keys=JSON.parse(file(truth))
const ids=Object.keys(keys)
const versions={previous,initial,trial}
if(final)versions.final=final
const output={hash,method:'Score quarter-note alignment, one-to-one ±70 ms. Derived clock. No fitted shift, bar phase or tempo level.',count:ids.length,
  targets:sum(Object.values(keys),x=>x.beats.length),direct:sum(Object.values(keys),x=>x.direct.length),
  longInterpolation:sum(Object.values(keys),x=>x.wide),
  transfers:Object.values(keys).map(({key,work,composer,movement,annotation,audio,scale})=>({key,work,composer,movement,annotation,audio,scale})),
  systems:{}}
assert.equal(ids.length,16)
for(const [v,path] of Object.entries(versions)){
  const {data}=JSON.parse(file(path))
  assert.equal(data.baseline,v==='previous')
  assert.equal(data.quick,false)
  assert.deepEqual(Object.keys(data.tracks).sort(),ids.slice().sort())
  if(v==='trial')assert.equal(data.pipeline['src/music/tracker.ts'],'e8de78bda444171c34bb0190d2c4843a5cbc6509982da4d86bd5c920ba6b64c7')
  const rows=ids.map(k=>{
    const ref=keys[k],r=data.tracks[k]
    assert.equal(r.audioSha256,ref.audio)
    const active=x=>x.filter(t=>t>=ref.start-.0700001&&t<=ref.end+.0700001)
    const q=active(r.beats)
    return {id:k,composer:ref.composer,quarter:pair(ref.beats,q,.07),direct:pair(ref.direct,q,.07),
      crest:pair(ref.beats,active(r.passes.slice(1)),.07),estimate:r.bpm,path:r.tracking?.path||null}
  })
  function rollup(rows){
    const q=summary(combine(rows.map(r=>r.quarter)))
    const d=summary(combine(rows.map(r=>r.direct)))
    const x=summary(combine(rows.map(r=>r.crest)))
    return {n:rows.length,quarter:q,estimatedRatio:q.detected/q.reference,
      direct:{hits:d.tp,targets:d.reference,recall:d.recall},passage:x,
      medianF1:quantile(rows.map(r=>summary(r.quarter).f1)),
      macroF1:sum(rows,r=>summary(r.quarter).f1)/rows.length}
  }
  const scores=rollup(rows)
  const each=rows.map(({id,estimate,path,...row})=>({id,estimate,path,...rollup([row])}))
  const composer=Object.fromEntries([...new Set(rows.map(r=>r.composer))].map(c=>[c,rollup(rows.filter(r=>r.composer===c))]))
  const {outliers,...control}=playability(data.tracks)
  const significant=outliers.filter(x=>x.type!=='phrase'||x.lost)
  output.systems[v]={scores,each,composer,play:control,significant,pipeline:data.pipeline}
  console.log(v,scores.quarter.f1,scores.estimatedRatio,scores.direct.recall,scores.passage.precision,control.results.apex.rate,control.safeguards.fallback)
}
save(dest,JSON.stringify(output,null,2)+'\n')
