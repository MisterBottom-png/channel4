/** Sundrift 2. Compare cold local-file runs to the shipped 1.0 report,
 * using exactly the same 98 transfers and 10 controllers as before.
 * Only run this after completing the normal browser benchmark. The input
 * directory can contain other data. Only the six named cohorts are opened. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../benchmark-bundle.mjs'
import { playability,quantile,sum } from '../statistics.mjs'
const [dir,out]=process.argv.slice(2)
assert.ok(dir&&out,'Provide directory containing benchmark outputs and an output path.')
const read=path=>JSON.parse(file(path))
const previous=read('reports/all-courses.json')
const baseline=read('reports/game.json')
const oldPress=read('reports/press.json')
const cadenceHash=digest(file('scripts/research/cadence.ts'))
const policies=['whole','brief','gap2','gap3','gap4','gap5','gap6']
function cadence(tracks){
  const list=Object.values(tracks)
  const seconds=sum(list,x=>x.duration)
  const basis=sum(list,x=>x.cadence.whole.score)
  const out={}
  for(const name of policies){
    const rows=list.map(x=>x.cadence[name])
    const total=k=>sum(rows,r=>r[k])
    const minGap=Math.min(...rows.map(r=>r.minGap??Infinity))
    if(name.startsWith('gap'))assert.ok(minGap+1e-8>=Number(name.slice(3)))
    const score=total('score')
    out[name]={songs:rows.length,seconds,presses:total('presses'),rate:60*total('presses')/seconds,
      held:total('holdSeconds')/seconds,minGap,score,fraction:score/basis,
      smooth:total('smooth'),perfect:total('perfect'),miss:total('misses'),
      landings:total('landings'),tip:total('tip'),scheduled:total('scheduled'),within70:total('within70ms')}
  }
  return out
}
const names={
  Project:'project','1917 jazz':'archival','1925 blues':'blues',
  'Bach piano':'bach','String quartets':'quartets','Schubert piano':'schubert'
}
const result={
  method:'Audio SHA-256 matched to Sundrift 1.0. One song per local-file analysis. Identical integrator in preflight, play and replay. Only internally scheduled crest crossings are considered in the engineering measurements. Independent musical labels are reported separately.',
  groups:{},recordings:{}
}
const keys=['count','seconds','crests','interval','lifts','finished','trials','limits','byType','results','tracksWithMissing','tracksWithClockOutliers']
function summary(label,tracks){
  const current=playability(tracks)
  const {count,seconds,crests,interval,lifts,results,safeguards:limits,byType}=current
  const trials=count*Object.keys(results).length
  const finished=sum(Object.values(results),v=>v.completed)
  const old=previous.groups[label].game
  assert.equal(old.count,count)
  assert.ok(Math.abs(old.seconds-seconds)<.00001)
  assert.equal(old.trials,trials)
  const diff=current.perSong.map(x=>x.rate-previous.perTrack[x.key].game.rate)
  const rates={more:diff.filter(x=>x>1e-6).length,same:diff.filter(x=>Math.abs(x)<=1e-6).length,
    fewer:diff.filter(x=>x< -1e-6).length,medianChange:quantile(diff)}
  return {v1:Object.fromEntries(keys.map(k=>[k,old[k]])),
    v2:{count,seconds,crests,interval,lifts,finished,trials,limits,byType,results,
      tracksWithMissing:current.perSong.filter(x=>x.actual.measured<x.crests-1).length,
      tracksWithClockOutliers:current.perSong.filter(x=>x.actual.max>70).length},
    presses:rates}
}
const all={}
for(const [group,stem] of Object.entries(names)){
  const input=read(join(dir,stem+'.json'))
  const {data}=input
  assert.ok(!data.baseline&&!data.quick&&!data.ablation)
  assert.equal(data.cadence,cadenceHash)
  if(group==='Project'){
    for(const [name,sha] of Object.entries(data.pipeline))assert.equal(digest(file(name)),sha,name)
    result.pipeline=data.pipeline
    result.browser=data.browser
    assert.deepEqual(input.labelled.map(x=>x.ref),baseline.labelled.map(x=>x.ref))
    const accuracy=['beats','downbeats','meter','sections','sectionLoose','type','cue','crest','passage','rideClock','lift']
    result.sameMusicLabels={v1:{},v2:{}}
    for(const key of accuracy){
      result.sameMusicLabels.v1[key]=baseline.overall[key]
      result.sameMusicLabels.v2[key]=input.overall[key]
    }
  }
  assert.equal(data.browser,result.browser)
  assert.deepEqual(data.pipeline,result.pipeline)
  for(const [id,t] of Object.entries(data.tracks)){
    const old=previous.perTrack[id]
    assert.ok(old&&!Object.hasOwn(all,id))
    assert.equal(group,old.group)
    assert.equal(old.file,t.audioSha256)
    assert.equal(old.seconds,t.duration)
    assert.equal(Object.keys(t.policies).length,10)
    assert.ok(t.tracking.neural)
    assert.equal(t.cadence.whole.score,t.policies.apex.score)
    assert.equal(t.cadence.whole.presses,t.policies.apex.presses)
    assert.equal(t.cadence.whole.landings,t.policies.apex.landings.length)
    for(const k of policies)assert.equal(t.cadence[k].crossings,t.crests.length-1)
    const report=playability({[id]:t})
    const lost=t.links.filter(x=>x.removed||Math.abs(x.initial)<=.07&&x.status!=='aligned')
    assert.equal(lost.length,sum(Object.values(report.byType),x=>x.sacrificed))
    const r=report.perSong[0]
    const before=old.game
    result.recordings[id]={group,sha256:old.file,cadence:t.cadence,
      v1:Object.fromEntries(Object.keys(r).map(k=>[k,before[k]])),
      v2:{...r,completed:sum(Object.values(report.results),x=>x.completed),adjustments:t.guards.length,
        changedEvents:lost,suppressed:t.suppressed,failedPasses:t.failures,launchContacts:report.results.early.lifts}}
    all[id]=t
  }
  result.groups[group]=summary(group,data.tracks)
}
assert.equal(Object.keys(all).length,98)
const report=cadence(all)
result.pressStudy={
  protocol:'Repeat the 1.0 press deletion experiment. Remove nonfinal holds shorter than 200 ms, then take the first press at each minimum interval. No boosts or retiming.',
  helper:cadenceHash,
  v1:Object.fromEntries(policies.map(name=>[name,oldPress.policies[name==='whole'?'reference':name]])),
  v2:report
}
const total=result.groups['All recordings']=summary('All recordings',all)
console.log(total.v2.finished,'/',total.v2.trials,total.v2.limits)
console.log('Reference crossing',total.v2.results.apex.clock,'presses',total.presses)
save(out,JSON.stringify(result,null,2)+'\n')
