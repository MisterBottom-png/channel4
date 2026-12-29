/** Performance of the independently released neural checkpoints on the
 * Open Well-Tempered Clavier performances. Only score-derived beat and
 * downbeat anchors are used. Includes no audio or transcribed content. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { digest } from '../../benchmark-bundle.mjs'
import { pair,combine,summary } from '../../score.mjs'
const [truth,folder,dest]=process.argv.slice(2)
const hash=digest(file(truth))
assert.equal(hash,'2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002')
const target=JSON.parse(file(truth))
const ids=Object.keys(target).filter(k=>target[k].meter)
const out={hash,count:ids.length,models:{}}
for(const model of ['small0','final0']){
  const rows=ids.map(k=>{
    const ref=target[k],prediction=JSON.parse(file(join(folder,k+'-'+model+'.json')))
    assert.equal(prediction.model,model)
    assert.ok(Math.abs(prediction.duration-ref.duration)<3)
    const active=x=>x.filter(t=>t>=ref.start-.0700001&&t<=ref.end+.0700001)
    const beats=active(prediction.beats),bars=active(prediction.downbeats)
    return {id:k,bwv:ref.key,meter:ref.meter,beats:pair(ref.beats,beats,.07),bars:pair(ref.bars,bars,.07),
      direct:pair(ref.direct,beats,.07),directBars:pair(ref.directBars,bars,.07)}
  })
  function rollup(list){
    const s=k=>summary(combine(list.map(r=>r[k])))
    const beats=s('beats'),bars=s('bars')
    return {count:list.length,beats,downbeats:bars,beatRateRatio:beats.detected/beats.reference,
      beatAnchorRecall:s('direct').recall,barAnchorRecall:s('directBars').recall}
  }
  const all=rollup(rows)
  out.models[model]={all,common:rollup(rows.filter(r=>r.meter==='4/4')),other:rollup(rows.filter(r=>r.meter!=='4/4')),
    each:rows.map(r=>({id:r.id,bwv:r.bwv,meter:r.meter,...rollup([r])}))}
  console.log(model,all.beats.f1,all.downbeats.f1,all.beatRateRatio)
}
save(dest,JSON.stringify(out,null,2)+'\n')
