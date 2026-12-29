/** Compare complete browser runs from two checkouts. Never score a
 * different transfer, quick scan, interpolation-only test or dry run. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save,readdirSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { pair,combine,summary } from '../../score.mjs'
import { playability,sum } from '../../statistics.mjs'
const [older,current,output,labels,library]=process.argv.slice(2)
assert.ok(older&&current&&output,'Two measurement folders, export path, optional label folder and research directory.')
const read=p=>JSON.parse(file(p,'utf8'))
const main=read('reports/game.json')
const labs={}
for(const {key,ref,group} of main.labelled){
  labs[key]={start:-1,openEnd:ref.pulseEnd,beats:ref.beats,bars:ref.downbeats,audio:ref.audioSha256,
    meter:ref.meter,group:group==='reference'?'development':'diagnostic',ref}
}
if(labels){
  for(const [name,checksum] of [
    ['quartet-labels','8c779d91bfd026991f7bc334b497b48e27b80d67582e289f4f1ccabf039d820e'],
    ['schubert-labels','42c27b1f9d05f6610b32a1825d01e843a17d3323086fdd9f0a048d21fdaff25d'],
    ['piano-truth','2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002']]){
    const path=join(labels,name+'.json')
    assert.equal(digest(file(path)),checksum)
    Object.assign(labs,read(path))
  }
}
// Use the same transfer calibration as the original archival evaluation.
function archival(key,duration){
  const cal=read(join(library,'pd',key+'.timing.json'))
  const cent=read('reports/frame-centre.json')
  const times=t=>cal.offset+(t-cent.offsetSeconds)*cal.rate
  const filter=ts=>ts.map(times).filter(t=>t>=0&&t<duration)
  if(key==='st_louis_blues'){
    const folder=join(library,'human/jaah/annotations/beats')
    const name=readdirSync(folder).find(x=>x.endsWith(key+'.beats'))
    const rows=file(join(folder,name),'utf8').trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number))
    return {start:0,end:duration,beats:filter(rows.map(r=>r[0])),bars:filter(rows.filter(r=>r[1]===1).map(r=>r[0])),meter:'4/4'}
  }
  assert.equal(key,'livery_stable_blues')
  const truth=read(join(library,'jaah/annotations',key+'.json'))
  return {start:0,end:duration,beats:filter(truth.parts.flatMap(p=>p.beats)),meter:'4/4',
    bars:filter(truth.parts.flatMap(p=>p.beats.filter((_,i)=>!(i%Number((p.metre||truth.metre).split('/')[0])))))}
}
const old={},now={},rows={},sets={},music={},change=[]
const result={method:'One-to-one matching in audio seconds. No level, phase or time adjustment. See TIMING.md for cohorts and tolerances.',
  before:{},after:{},groups:{},tracks:rows,beatLosses:[]}
const cohorts=labels?{project:21,archival:1,blues:1,bach:39,quartets:16,schubert:20}:{project:21}
const detail=(r)=>{
  const mode=k=>sum((r.timing||[]).filter(s=>s.mode===k),s=>s.end-s.start)
  return {bpm:r.bpm,meter:r.meter,beats:r.beats.length,bars:r.downbeats.length,seconds:r.duration,
    crossings:r.checked.crossings,misses:r.checked.misses,presses:r.policies.apex.presses,
    smooth:r.smoothing,fallback:r.fallback,attempts:r.attempts,regular:r.regularGrid,landings:r.checked.landings,
    sacrificed:r.links.filter(x=>x.removed||Math.abs(x.initial)<=.07&&x.status!=='aligned'),
    maxErrorMs:1000*r.checked.maxError,free:mode('free'),transition:mode('transition'),locked:mode('beat')}
}
function score(label,r){
  const valid=arr=>arr.filter(t=>label.openEnd?t<label.openEnd:t>=label.start-.0700001&&t<=label.end+.0700001)
  const a=valid(r.beats),ride=valid(r.passes.slice(1))
  const raw={beat:pair(label.beats,a,.07),riderBeat:pair(label.beats,ride,.07)}
  const metrics={}
  if(label.direct?.length)raw.directRecall=pair(label.direct,a,.07)
  if(label.bars?.length){
    raw.downbeat=pair(label.bars,valid(r.downbeats),.07)
    raw.riderBar=pair(label.bars,ride,.15)
    metrics.correctMeter=r.meter===label.meter
    // Each aligned bar must have both its boundaries and all its labelled
    // interior beats, with no extras. Do not equate half/double pulses.
    const beats=new Set(raw.beat.matches.map(x=>x.reference))
    const boundaries=new Map(raw.downbeat.matches.map(x=>[x.reference,x.detected]))
    metrics.complete=0
    metrics.available=label.bars.length-1
    for(let i=1;i<label.bars.length;i++){
      const lo=label.bars[i-1],hi=label.bars[i]
      const b=boundaries.get(lo),e=boundaries.get(hi)
      if(b===undefined||e===undefined)continue
      const refs=label.beats.filter(t=>t>=lo-1e-5&&t<hi-1e-5)
      const hits=a.filter(t=>t>=b-.001&&t<e-.001)
      if(refs.length&&refs.length===hits.length&&refs.every(t=>beats.has(t)))metrics.complete++
    }
  }
  if(label.ref){
    const ref=label.ref
    raw.structure=pair(ref.sections.slice(1).map(s=>s.time),r.sections.slice(1),.5)
    raw.cue=pair(ref.events.map(e=>e.time),r.cues.map(c=>c.time),.25)
    raw.riderEvent=pair(ref.events.map(e=>e.time),r.passes,.15)
  }
  return {raw,report:{...metrics,...Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,summary(v)]))}}
}
function verified(r){
  assert.ok(r.tracking.neural&&r.checked&&r.checked.misses===0)
  assert.ok(r.checked.maxError<=.07000001)
  assert.equal(Object.keys(r.policies).length,10)
  assert.ok(Object.values(r.policies).every(p=>p.completed))
}
const collect=(group,id)=>(sets[group]??=[]).push(id)
for(const [group,count] of Object.entries(cohorts)){
  for(const [folder,field,store] of [[older,'before',old],[current,'after',now]]){
    const {data}=read(join(folder,group+'.json'))
    assert.ok(!data.baseline&&!data.quick&&!data.ablation)
    assert.equal(Object.keys(data.tracks).length,count)
    if(group==='project'){
      result[field]={pipeline:data.pipeline,browser:data.browser,harness:data.harness}
    }else{
      assert.deepEqual(result[field].pipeline,data.pipeline)
      assert.equal(result[field].browser,data.browser)
      assert.equal(result[field].harness,data.harness)
    }
    Object.assign(store,data.tracks)
  }
  for(const id of Object.keys(now).filter(k=>!rows[k])){
    const x=old[id],y=now[id]
    assert.equal(x.audioSha256,y.audioSha256)
    assert.equal(main.data.tracks[id]?.audioSha256??x.audioSha256,y.audioSha256)
    assert.equal(x.duration,y.duration)
    verified(x);verified(y)
    const row=rows[id]={group,old:detail(x),new:detail(y),decisions:y.tracking.decisions,sha256:y.audioSha256,
      sources:(y.sources??[]).reduce((a,k)=>{a[k]=(a[k]||0)+1;return a},{}),boosts:y.policies.boost.grades}
    if(x.beats.length!==y.beats.length)change.push(id)
    collect(group,id)
    if(group==='project'&&main.data.tracks[id]?.path?.startsWith('assets/'))collect('builtIn',id)
    const label=group==='archival'||group==='blues'?archival(id,y.duration):labs[id]
    if(!label?.beats?.length||group==='bach'&&!label.meter)continue
    if(label.audio&&group==='project')assert.equal(label.audio,x.audioSha256)
    if(label.group)collect(label.group,id)
    const a=score(label,x),b=score(label,y)
    row.old.match=a.report;row.new.match=b.report
    music[id]={before:a.raw,after:b.raw}
    if(a.report.beat.f1>b.report.beat.f1+1e-9)result.beatLosses.push(id)
  }
}
function aggregate(keys,field){
  const tracks=field==='before'?old:now
  const board=playability(Object.fromEntries(keys.map(id=>[id,tracks[id]])))
  const metric=keys.map(id=>rows[id][field==='before'?'old':'new'])
  const labels=metric.filter(x=>x.match)
  const scores=keys.filter(k=>music[k]).map(k=>music[k][field])
  const measures={}
  for(const k of Object.keys(scores[0]??{}))measures[k]=summary(combine(scores.filter(s=>s[k]).map(s=>s[k])))
  return {scored:labels.length,...measures,signatures:labels.filter(v=>v.match.correctMeter).length,
    complete:sum(labels,x=>x.match.complete||0),available:sum(labels,x=>x.match.available||0),
    songs:keys.length,attempts:board.safeguards,pressesPerMin:60*sum(metric,r=>r.presses)/board.seconds,
    missed:sum(metric,r=>r.misses),sacrificed:sum(metric,r=>r.sacrificed.length),
    maxErrorMs:Math.max(...metric.map(r=>r.maxErrorMs)),crossings:sum(metric,r=>r.crossings),
    controllers:sum(Object.values(board.results),r=>r.completed)}
}
const pct=x=>x===undefined?'-':(x*100).toFixed(3)
for(const [name,keys] of Object.entries(sets)){
  const a=aggregate(keys,'before'),b=aggregate(keys,'after')
  console.log(name,keys.length,'beat',pct(a.beat?.f1),pct(b.beat?.f1),'bars',pct(a.downbeat?.f1),pct(b.downbeat?.f1),'ride',pct(a.riderBeat?.precision),pct(b.riderBeat?.precision),'meter',a.signatures,b.signatures,'complete',a.complete,b.complete)
  result.groups[name]={before:a,after:b}
}
result.beatCountChanged=change
console.log('Beat count changes',change,'F1 losses',result.beatLosses)
assert.equal(sets.development.length,6)
assert.equal(sets.diagnostic.length,5)
assert.equal(sets.builtIn.length,6)
save(output,JSON.stringify(result,null,2)+'\n')
for(const key of [...sets.development,...sets.diagnostic])assert.ok(!result.beatLosses.includes(key),key)
