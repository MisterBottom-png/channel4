/** Compare the frozen phase trial with the public version on recordings.
 * No recording, reference time or prediction enters the candidate selector. */
import { strict as assert } from 'node:assert'
import { isDeepStrictEqual as same } from 'node:util'
import { readFileSync as file,writeFileSync as save,readdirSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { combine,pair,summary } from '../../score.mjs'
import { playability,sum } from '../../statistics.mjs'
const [dir,library,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const main=read('reports/game.json')
const old=main.data.pipeline
const candidate={...old,'src/music/measure.ts':digest(file('scripts/research/phase/measure.txt'))}
const controls=read('reports/phase/extra.json').assessment
assert.equal(controls.improved,true)
assert.deepEqual(controls.lossExceedsTwoPoints,[])
const results={rule:candidate['src/music/measure.ts'],protocol:digest(file('scripts/research/phase/TRANSFER.md')),groups:{}}
const local=name=>read(join(dir,name+'.json'))
const bench=id=>[local(id).data,local('music-phase-'+id).data]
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
const keys=['meter','bars','downbeats','phrases','sections','cues','launches','crests','passes','policies']
const independent={gains:[],losses:[],alignmentLoss:[],risks:[],unchanged:0}
function run(group,id,n,subset){
  const [a,b]=bench(id)
  assert.deepEqual(a.pipeline,old)
  assert.deepEqual(b.pipeline,candidate)
  assert.equal(a.browser,b.browser)
  for(const x of [a,b])assert.ok(!x.baseline&&!x.quick&&!x.ablation)
  assert.deepEqual(Object.keys(a.tracks),Object.keys(b.tracks))
  const ids=subset||Object.keys(a.tracks)
  assert.equal(ids.length,n)
  const isProject=id==='latest-game'
  const isArchive=id==='archival-latest'||id==='stlouis-latest'
  const changed=Object.fromEntries(keys.map(k=>[k,[]]))
  const scores=Object.fromEntries(['game','trial'].map(k=>[k,{bar:[],rider:[],barRider:[]}]))
  const details=[]
  for(const key of ids){
    const x=a.tracks[key],y=b.tracks[key]
    assert.equal(x.audioSha256,y.audioSha256)
    assert.equal(x.duration,y.duration)
    assert.deepEqual(x.beats,y.beats)
    const changes=[]
    for(const field of keys){
      if(!same(x[field],y[field])){changed[field].push(key);changes.push(field)}
    }
    const l=isArchive?archival(key,x.duration):labs[key]
    if(l?.audio)assert.equal(l.audio,x.audioSha256)
    const risks=[]
    if(y.fallback&&!x.fallback)risks.push('fallback')
    if(y.suppressed.length>x.suppressed.length)risks.push('suppressed launch')
    for(const [name,r] of Object.entries(y.policies)){
      if(!r.completed)risks.push(name+' incomplete')
      if(r.crossings.length!==y.crests.length)risks.push(name+' missing crest')
    }
    if(risks.length)independent.risks.push({key,risks})
    const parts={}
    for(const [v,r] of [['game',x],['trial',y]]){
      const o=parts[v]={}
      if(!l||!l.beats?.length||id==='piano-final'&&!l.meter)continue
      const valid=arr=>arr.filter(t=>l.openEnd?t<l.openEnd:t>=l.start-.0700001&&t<=l.end+.0700001)
      const board=valid(r.passes.slice(1))
      const add=(name,truth,detected,window)=>{
        const m=pair(truth,detected,window)
        o[name]=summary(m)
        scores[v][name].push(m)
      }
      add('rider',l.beats,board,.07)
      if(l.bars?.length){
        add('bar',l.bars,valid(r.downbeats),.07)
        add('barRider',l.bars,board,.15)
      }
    }
    if(!isProject){
      const {game:p,trial:q}=parts
      if(q.bar?.f1>p.bar?.f1)independent.gains.push(key)
      if(q.bar?.f1<p.bar?.f1)independent.losses.push(key)
      if(q.rider?.precision<p.rider?.precision-.02||q.barRider?.precision<p.barRider?.precision-.02)independent.alignmentLoss.push(key)
      if(!changes.length)independent.unchanged++
    }
    if(changes.length)details.push({key,changes,...parts})
  }
  const combined=(input,measurements)=>{
    const tracks=Object.fromEntries(ids.map(k=>[k,input.tracks[k]]))
    const {results:r,safeguards,byType}=playability(tracks)
    return {completed:sum(Object.values(r),v=>v.completed),trials:ids.length*Object.keys(r).length,apex:r.apex,
      safeguards,byType,...Object.fromEntries(Object.entries(measurements).filter(([,rows])=>rows.length).map(([k,rows])=>[k,summary(combine(rows))]))}
  }
  const out=results.groups[group]={n,changed,details,game:combined(a,scores.game),trial:combined(b,scores.trial)}
  console.log(group,details.length,changed.downbeats.length,changed.crests.length,out.game.bar?.f1,out.trial.bar?.f1,out.trial.completed)
}
for(const group of ['reference','holdout']){
  const ids=main.labelled.filter(x=>x.group===group).map(x=>x.key)
  run(group,'latest-game',group==='reference'?6:5,ids)
}
const other=Object.keys(main.data.tracks).filter(k=>!labs[k])
run('other','latest-game',10,other)
run('jazz','archival-latest',1)
run('blues','stlouis-latest',1)
run('piano','piano-final',39)
run('quartet','quartet-final',16)
run('schubert','schubert-game',20)
results.independent=independent
results.total=sum(Object.values(results.groups),x=>x.n)
assert.equal(results.total,98)
console.log(independent)
save(dest,JSON.stringify(results,null,2)+'\n')
