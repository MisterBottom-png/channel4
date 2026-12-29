/** End-to-end test of the two proposed roles of harmonic change. Each
 * positional pair is one normal Sundrift run and one archival.mjs output.
 * The output includes no audio or annotation file. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { isDeepStrictEqual as same } from 'node:util'
import { playability,sum } from '../../statistics.mjs'
import { digest } from '../../benchmark-bundle.mjs'
const [dest,...paths]=process.argv.slice(2)
assert.equal(paths.length,6)
const variants=['initial','sections','phrases']
const out={roleProtocol:digest(file(new URL('./ROLE.md',import.meta.url))),versions:{}}
let first
for(const tag of variants){
  const read=()=>JSON.parse(file(paths.shift(),'utf8'))
  const {data,overall,labelled}=read()
  const archive=read()
  assert(!data.baseline&&!data.quick&&!data.ablation)
  assert.equal(archive.recording,'livery_stable_blues')
  first??=data
  const tracks=data.tracks
  const ids=Object.keys(tracks)
  const {count,crests,interval,lifts,results,safeguards,byType}=playability(tracks)
  assert.equal(count,21)
  assert.equal(labelled.length,11)
  const changed=Object.fromEntries(['beats','downbeats','sections','phrases','cues','launches','crests','passes'].map(
    k=>[k,ids.filter(id=>!same(tracks[id][k],first.tracks[id][k]))]))
  for(const id of ids)assert.equal(tracks[id].audioSha256,first.tracks[id].audioSha256)
  const proposals=Object.fromEntries(ids.filter(id=>tracks[id].harmonic?.length).map(id=>[id,tracks[id].harmonic]))
  const total=sum(Object.values(proposals),a=>a.length)
  const rates=ids.map(id=>(tracks[id].policies.apex.presses-first.tracks[id].policies.apex.presses)*60/tracks[id].duration)
  const maxIncrease=Math.max(0,...rates)
  const play={count,crests,interval,lifts,reference:results.apex,safeguards,byType,
    completed:sum(Object.values(results),r=>r.completed),policies:Object.keys(results).length,maxIncrease}
  const music=Object.fromEntries(['beats','downbeats','sections','sectionLoose','type','passage','crest','clock'].map(k=>[k,overall[k]]))
  const {current:performance,withheldHybrid:outOfFold}=archive.scores
  out.versions[tag]={pipeline:data.pipeline,labels:labelled.length,changed,proposals,total,music,play,
    archive:{sha256:archive.sha256,performance,outOfFold}}
  console.log(tag,changed.crests.length,total,music.sections.f1,music.sectionLoose.f1,music.passage.tp,
    performance.phraseEdges.tp,performance.actualCrossingToForm.tp,performance.actualCrossingToBar.precision)
}
const {initial,phrases}=out.versions
const unchanged=['beats','downbeats','sections','cues','launches'].every(k=>!phrases.changed[k].length)
const a=initial.archive.performance,b=phrases.archive.performance
out.criteria={
  sameGridAndLaunch:unchanged,
  improvesJazzForm:b.phraseEdges.tp>a.phraseEdges.tp||b.actualCrossingToForm.tp>a.actualCrossingToForm.tp,
  eventMatches:phrases.music.passage.tp>=initial.music.passage.tp,
  allRunsCompleted:phrases.play.completed===phrases.play.policies*phrases.play.count,
  noExtraRejections:phrases.play.safeguards.retried<=initial.play.safeguards.retried&&phrases.play.safeguards.fallback<=initial.play.safeguards.fallback,
  noMisses:phrases.play.reference.miss===0&&b.landingScore.split('/')[0]===b.landingScore.split('/')[1],
  burden:phrases.play.maxIncrease<=1&&b.gesturesPerMinute-a.gesturesPerMinute<=1,
}
out.selected=Object.values(out.criteria).every(x=>x)?'phrases':'initial'
console.log(out.criteria,out.selected)
save(dest,JSON.stringify(out,null,2)+'\n')
