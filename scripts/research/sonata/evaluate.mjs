/** Frozen report inputs. Uses no name, note or sound features as model input. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { pair,combine,summary } from '../../score.mjs'
import { digest } from '../../benchmark-bundle.mjs'
import { sum } from '../../statistics.mjs'
const [path,previous,initial,final,dest]=process.argv.slice(2)
const hash=digest(file(path))
assert.equal(hash,'683cba6ed83509daac38ecdfb3497500f898bbe06ac3ea6b2283d92003bab114')
const data=JSON.parse(file(path)), keys=Object.keys(data)
const frozen=JSON.parse(file('reports/tactus/quartet.json'))
const types=['major','supported','zones','cadence','minus','plus']
const tolerances={sections:.5,broad:3,phrases:.5,cues:.5,crest:.15,passage:.15}
const results={hash,source:'Algomus Mozart quartet analysis, Allegraud et al. 2019, DOI 10.5334/tismir.27. ODbL annotations. Numeric timing crosswalk via MusicNet.',
  design:digest(file('scripts/research/sonata/PROTOCOL.md')),
  tolerance:tolerances,
  validation:Object.fromEntries(keys.map(id=>[id,data[id].mapping])),
  counts:{},systems:{}}
for(const t of types){
  const entries=keys.map(k=>data[k].targets[t])
  results.counts[t]={total:sum(entries,r=>r.times.length),omitted:sum(entries,r=>r.omitted),interpolated:sum(entries,r=>r.interpolated)}
}
function test(row,targets){
  for(const field of ['sections','phrases','crests','passes'])assert.equal(row[field][0],0)
  assert.equal(row.crests.length,row.passes.length)
  const pred={sections:row.sections.slice(1),broad:row.sections.slice(1),phrases:row.phrases.slice(1),
    cues:row.cues.map(x=>x.time).filter(t=>t>0),crest:row.crests.slice(1),passage:row.passes.slice(1)}
  const out={}
  for(const [k,seq] of Object.entries(pred)){
    assert.ok(seq.every((v,i)=>Number.isFinite(v)&&(!i||v>=seq[i-1])))
    out[k]=pair(targets,seq,tolerances[k])
  }
  return out
}
for(const [version,source] of Object.entries({previous,initial,final})){
  const run=JSON.parse(file(source)).data
  assert.deepEqual(run.pipeline,frozen.systems[version].pipeline)
  const scores=results.systems[version]={all:{},pieces:{}}
  for(const k of keys){
    const row=run.tracks[k],info=data[k]
    assert.equal(row.audioSha256,info.transfer)
    assert.equal(row.audioSha256,frozen.transfers.find(r=>r.key===k).audio)
    assert.equal(Object.keys(row.policies).length,10)
    assert.ok(Object.values(row.policies).every(e=>e.completed))
    scores.pieces[k]={}
  }
  for(const kind of types){
    const pieces=keys.map(k=>test(run.tracks[k],data[k].targets[kind].times))
    const overall={}
    for(const field of Object.keys(tolerances)){
      const tests=pieces.map(p=>p[field])
      overall[field]=summary(combine(tests))
      tests.forEach((v,i)=>{
        const stats=scores.pieces[keys[i]]
        stats[kind]??={}
        stats[kind][field]=summary(v)
      })
    }
    scores.all[kind]=overall
    console.log(version,kind,overall.sections.reference,overall.sections.detected,
      overall.sections.tp,overall.broad.tp,overall.phrases.tp,overall.cues.tp,overall.crest.tp,overall.passage.tp)
  }
}
save(dest,JSON.stringify(results,null,2)+'\n')
