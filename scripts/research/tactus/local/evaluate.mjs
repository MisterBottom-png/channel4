/** Compare the single predeclared variable-subdivision trial against the
 * unchanged release. Ground truth enters only after both sets of runs. */
import { strict as assert } from 'node:assert'
import { isDeepStrictEqual as same } from 'node:util'
import { readFileSync as file,writeFileSync as save,readdirSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../../benchmark-bundle.mjs'
import { combine,pair,summary } from '../../../score.mjs'
import { playability,sum } from '../../../statistics.mjs'
const [dir,library,barsFile,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const main=read('reports/game.json')
const old=main.data.pipeline
const candidate={...old,'src/music/tracker.ts':digest(file('scripts/research/tactus/local/tracker.txt'))}
const measures=read(barsFile).systems
assert.deepEqual(measures.release,read('reports/tactus/full-bars.json').systems.release)
const results={rule:candidate['src/music/tracker.ts'],protocol:digest(file('scripts/research/tactus/local/PROTOCOL.md')),
  groups:{},risks:[],complete:{live:measures.release.totals,trial:measures.piecewise.totals}}
const local=name=>read(join(dir,name+'.json'))
const bench=id=>[local(id).data,local('varied-'+id).data]
const hash=p=>digest(file(join(dir,p+'.json')))
const labs={}
for(const [id,expected] of [
  ['quartet-labels','8c779d91bfd026991f7bc334b497b48e27b80d67582e289f4f1ccabf039d820e'],
  ['schubert-labels','42c27b1f9d05f6610b32a1825d01e843a17d3323086fdd9f0a048d21fdaff25d'],
  ['piano-truth','2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002']]){
  assert.equal(hash(id),expected)
  Object.assign(labs,local(id))
}
for(const {key,ref} of main.labelled){
  labs[key]={start:-1,end:ref.pulseEnd-.0700001,openEnd:ref.pulseEnd,beats:ref.beats,bars:ref.downbeats,audio:ref.audioSha256}
}
function archival(key,duration){
  const cal=read(join(library,'pd',key+'.timing.json'))
  const cent=read('reports/frame-centre.json')
  const times=t=>cal.offset+(t-cent.offsetSeconds)*cal.rate
  const filter=ts=>ts.map(times).filter(t=>t>=0&&t<duration)
  if(key==='st_louis_blues'){
    const folder=join(library,'human/jaah/annotations/beats')
    const name=readdirSync(folder).find(x=>x.endsWith(key+'.beats'))
    const rows=file(join(folder,name),'utf8').trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number))
    return {start:0,end:duration,beats:filter(rows.map(r=>r[0])),bars:filter(rows.filter(r=>r[1]===1).map(r=>r[0]))}
  }
  assert.equal(key,'livery_stable_blues')
  const truth=read(join(library,'jaah/annotations',key+'.json'))
  return {start:0,end:duration,beats:filter(truth.parts.flatMap(p=>p.beats)),bars:filter(truth.parts.flatMap(p=>
    p.beats.filter((_,i)=>!(i%Number((p.metre||truth.metre).split('/')[0])))))}
}
const aspect=['beats','downbeats','meter','cues','crests','launches','policies']
function compare(name,id,count,subset){
  const [a,b]=bench(id)
  const ids=subset||Object.keys(a.tracks)
  assert.equal(ids.length,count)
  assert.deepEqual(Object.keys(a.tracks),Object.keys(b.tracks))
  assert.equal(a.browser,b.browser)
  assert.deepEqual(a.pipeline,old)
  assert.deepEqual(b.pipeline,candidate)
  for(const test of [a,b])assert.ok(!test.baseline&&!test.quick&&!test.ablation)
  const changed=[],songs=[]
  const releaseById=new Map(measures.release.each.map(x=>[x.id,x]))
  const trialById=new Map(measures.piecewise.each.map(x=>[x.id,x]))
  let improved=0,worse=0
  for(const key of ids){
    const live=a.tracks[key],trial=b.tracks[key]
    assert.equal(live.duration,trial.duration)
    assert.equal(live.audioSha256,trial.audioSha256)
    const effects=aspect.filter(k=>!same(live[k],trial[k]))
    const archive=name==='jazz'||name==='blues'
    const project=id==='latest-game'
    const label=archive?archival(key,live.duration):labs[key]
    // The WTC prelude with simultaneous meters is included in physics only.
    const scoreable=label?.beats?.length&&(name!=='piano'||!!label.meter)
    if(name==='piano')assert.equal(Boolean(scoreable),key!=='2310')
    const targets=label?.openEnd!==undefined?main.labelled.find(x=>x.key===key).ref:null
    function score(r){
      if(!scoreable)return {}
      const valid=arr=>arr.filter(t=>label.openEnd?t<label.openEnd:t>=label.start-.0700001&&t<=label.end+.0700001)
      const ans={beat:pair(label.beats,valid(r.beats),.07),ride:pair(label.beats,valid(r.passes.slice(1)),.07)}
      if(label.bars?.length){
        ans.bar=pair(label.bars,valid(r.downbeats),.07)
        ans.rideBar=pair(label.bars,valid(r.passes.slice(1)),.15)
        ans.signature=r.meter===(archive?'4/4':targets?.meter||label.meter)
      }
      if(targets){
        ans.events=pair(targets.events.map(t=>t.time),r.passes,.15)
        ans.sections=pair(targets.sections.slice(1).map(t=>t.time),r.sections.slice(1),.5)
      }
      return ans
    }
    const l=score(live),t=score(trial)
    const report=vals=>Object.fromEntries(Object.entries(vals).map(([field,m])=>[field,field==='signature'?m:summary(m)]))
    const x=report(l),y=report(t)
    if(x.beat){
      if(y.beat.f1>x.beat.f1)improved++
      if(y.beat.f1<x.beat.f1)worse++
    }
    if(effects.length)changed.push({key,effects,live:x,trial:y,standard:live.tracking.path,proposed:trial.tracking.path,
      meter:[live.meter,trial.meter],presses:[live.policies.apex.presses,trial.policies.apex.presses],
      complete:releaseById.has(key)?[releaseById.get(key).aligned,trialById.get(key).aligned]:undefined})
    const risk=reason=>results.risks.push({key,reason})
    if(trial.fallback&&!live.fallback||trial.smoothing>live.smoothing||trial.attempts>live.attempts)risk('more safety intervention')
    if(live.launches.some(x=>!trial.launches.some(y=>Math.abs(x-y)<.15)))risk('removed or shifted launch')
    if(!Object.values(trial.policies).every(o=>o.completed&&o.crossings.length===trial.crests.length))risk('incomplete ride')
    if(project&&trial.policies.apex.presses>live.policies.apex.presses)risk('more project presses')
    if(project&&effects.length&&(!y.events||y.events.recall<=x.events.recall))risk('unconfirmed cue gain')
    if((project||archive)&&x.beat&&(y.beat.f1<x.beat.f1||y.bar.f1<x.bar.f1||
        y.ride.precision<x.ride.precision||y.rideBar.precision<x.rideBar.precision||
        x.signature&&!y.signature||y.events?.recall<x.events?.recall||y.sections?.f1<x.sections?.f1))risk('lost development or archival timing')
    songs.push({key,live:l,trial:t})
  }
  function summarize(v,items){
    const tracks=Object.fromEntries(ids.map(k=>[k,items.tracks[k]]))
    const {results:r,safeguards,byType}=playability(tracks)
    const tally={completed:sum(Object.values(r),v=>v.completed),trials:count*10,apex:r.apex,safeguards,byType}
    const data=songs.map(x=>x[v]).filter(x=>x.beat)
    if(data.length){
      for(const field of Object.keys(data[0])){
        tally[field]=field==='signature'?data.filter(y=>y[field]).length:summary(combine(data.map(y=>y[field])))
      }
    }
    return tally
  }
  const live=summarize('live',a),trial=summarize('trial',b)
  const gain=!!(trial.beat&&trial.beat.f1>live.beat.f1&&trial.ride.precision>live.ride.precision)
  results.groups[name]={count,improved,worse,changed,live,trial,gain}
  console.log(name,changed.length,improved,worse,live.beat?.f1,trial.beat?.f1,trial.completed)
}
for(const group of ['reference','holdout']){
  compare(group,'latest-game',group==='reference'?6:5,main.labelled.filter(x=>x.group===group).map(x=>x.key))
}
compare('other','latest-game',10,Object.keys(main.data.tracks).filter(k=>!labs[k]))
compare('jazz','archival-latest',1)
compare('blues','stlouis-latest',1)
compare('piano','piano-final',39)
compare('quartet','quartet-final',16)
compare('schubert','schubert-game',20)
assert.equal(sum(Object.values(results.groups),x=>x.count),98)
const {piano:p,quartet:q,schubert:s}=results.groups
const gates={pianoPieces:p.improved>=2,timing:p.gain,noDownbeatLoss:p.trial.bar.f1>=p.live.bar.f1,
  signature:p.trial.signature>=p.live.signature,fullMeasure:measures.piecewise.totals.aligned>=measures.release.totals.aligned,
  safe:!results.risks.length,transfer:q.gain||s.gain}
results.gates=gates
results.eligible=Object.values(gates).every(Boolean)
console.log(gates,results.risks.length,results.eligible)
save(dest,JSON.stringify(results,null,2)+'\n')
