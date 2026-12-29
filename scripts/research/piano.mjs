/** Score both browser runs *after* freezing the independent reference.
 * Only MusicNet alignment metadata enters this module. No time shifting,
 * octave substitution, tempo fitting, or rescaling of the performance clock. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync } from 'node:fs'
import { digest } from '../benchmark-bundle.mjs'
import { combine,pair,summary } from '../score.mjs'
import { playability,quantile,sum } from '../statistics.mjs'
const [truth,older,newer,dest]=process.argv.slice(2)
const hash=digest(file(truth))
assert.equal(hash,'2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002')
const labels=JSON.parse(file(truth))
const previous=JSON.parse(file(older)).data
const current=JSON.parse(file(newer)).data
const keys=Object.keys(labels)
const musical=keys.filter(k=>labels[k].meter)
const totals={n:musical.length,beats:0,bars:0,direct:0,directBars:0,wide:0}
for(const k of musical){
  for(const f of ['beats','bars','direct','directBars','wide'])totals[f]+=labels[k][f].length
}
const result={source:'MusicNet · Kimiko Ishizaka, Open Well-Tempered Clavier I. Musician-verified note alignments and score meters. Derived pulse grid.',hash,totals,
  tolerance:0.07,transfers:keys.map(id=>({id,key:labels[id].key,sha256:previous.tracks[id].audioSha256,
    annotation:labels[id].annotationHash,meter:labels[id].meter,scale:labels[id].scale})),systems:{}}
assert.equal(previous.baseline,true)
for(const [version,data] of Object.entries({previous,current})){
  const tracks=data.tracks
  assert.deepEqual(Object.keys(tracks).sort(),keys.slice().sort())
  for(const k of keys){
    assert.equal(tracks[k].audioSha256,previous.tracks[k].audioSha256)
    assert.ok(Math.abs(tracks[k].duration-labels[k].duration)<3)
  }
  const scores=musical.map(id=>{
    const ref=labels[id],row=tracks[id]
    // Endpoints are included, with one matching window for deviations.
    // The test never extrapolates an opening downbeat over an initial rest.
    const active=arr=>arr.filter(t=>t>=ref.start-.0700001&&t<=ref.end+.0700001)
    const m=row.meter===ref.meter
    const weight=row.bars.reduce((s,[x,y,n])=>s+(n===ref.meter?
      Math.max(0,Math.min(ref.end,y)-Math.max(ref.start,x)):0),0)
    const groups=[]
    for(let i=1;i<row.downbeats.length;i++){
      const n=row.beats.filter(t=>t>=row.downbeats[i-1]-.001&&t<row.downbeats[i]-.001)
      if(n.length)groups.push(n.length)
    }
    const modal=groups.slice().sort((a,b)=>groups.filter(i=>i===b).length-groups.filter(i=>i===a).length||a-b)[0]
    const b=active(row.beats),d=active(row.downbeats),ride=active(row.passes.slice(1))
    return {id,key:ref.key,meter:ref.meter,observed:row.meter,correct:m,group:modal===ref.pulses,weight,seconds:ref.end-ref.start,
      beats:pair(ref.beats,b,.07),downbeats:pair(ref.bars,d,.07),
      direct:pair(ref.direct,b,.07),directBars:pair(ref.directBars,d,.07),
      passBeat:pair(ref.beats,ride,.07),passBar:pair(ref.bars,ride,.15)}
  })
  const fields=['beats','downbeats','direct','directBars','passBeat','passBar']
  function group(set){
    const out={count:set.length,correct:set.filter(r=>r.correct).length,grouping:set.filter(r=>r.group).length,
      covered:sum(set,x=>x.weight),seconds:sum(set,x=>x.seconds)}
    out.ratio=out.covered/out.seconds
    for(const f of fields){
      const combined=summary(combine(set.map(r=>r[f])))
      if(f==='direct'||f==='directBars'){
        // Other legitimate notes fall between directly supported anchors.
        // Unmatched predictions are not negatives for this subset.
        out[f]={anchors:combined.reference,hits:combined.tp,recall:combined.recall,mae:combined.mae,median:combined.median}
      }else{
        const values=set.map(r=>summary(r[f]).f1)
        out[f]={...combined,macro:sum(values)/values.length,medianSongF1:quantile(values)}
      }
    }
    return out
  }
  const rollup=group(scores)
  const each=scores.map(r=>({id:r.id,bwv:r.key,meter:r.meter,observed:r.observed,
    beat:summary(r.beats).f1,bar:summary(r.downbeats).f1,meterCoverage:r.weight/r.seconds,
    hitBeats:summary(r.passBeat).precision,hitBars:summary(r.passBar).precision}))
  const play=playability(tracks)
  const {outliers,...control}=play
  const misses=outliers.filter(x=>x.type!=='phrase'||x.lost)
  result.systems[version]={all:rollup,preludes:group(scores.filter(x=>x.key.endsWith('P'))),
    fugues:group(scores.filter(x=>x.key.endsWith('F'))),common:group(scores.filter(x=>x.meter==='4/4')),
    other:group(scores.filter(x=>x.meter!=='4/4')),each,play:control,missedCues:misses}
  console.log(version,rollup.beats.f1,rollup.downbeats.f1,rollup.correct,rollup.ratio,play.results.apex.rate,play.safeguards)
}
if(dest)writeFileSync(dest,JSON.stringify(result,null,2)+'\n')
