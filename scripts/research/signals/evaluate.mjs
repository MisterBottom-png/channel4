/** Score the predictions on the same blinded PCM, with no phase or octave
 * optimization. Check the estimated interval containing the centre of each
 * reference interval. An absent interval counts as a failure. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { pair,combine,summary } from '../../score.mjs'
import { sum,playability,offsets } from '../../statistics.mjs'
import { digest } from '../../benchmark-bundle.mjs'
const [truth,old,newer,dest,fast]=process.argv.slice(2)
const hash=digest(file(truth))
assert.equal(hash,'68df59f7fe7b2a856b5b72481fba524c440fd3885d8c4b4920a939a0ff7eaf0e')
const keys=JSON.parse(file(truth)),ids=Object.keys(keys)
const versions={previous:old,hybrid:newer}
if(fast)versions.quick=fast
const out={hash,source:'Analytical impulse and noise tests, without music. The 4% tolerance applies to the actual inter-pulse tempo at each reference interval midpoint, no octave allowance.',targets:ids.length,versions:{}}
function assess(k,row){
  const r=keys[k]
  assert.equal(row.audioSha256,r.audio)
  assert.ok(Math.abs(row.duration-r.duration)<.001)
  const changes=r.segments.slice(1).filter((s,i)=>s.meter!==r.segments[i].meter||s.from!==r.segments[i].to).map(s=>s.start)
  let correct=0,n=0,edited=0,onEdit=0
  for(let i=1,j=0;i<r.beats.length;i++){
    const a=r.beats[i-1],b=r.beats[i],at=(a+b)/2
    while(j+1<row.beats.length&&row.beats[j+1]<at)j++
    const period=row.beats[j+1]-row.beats[j]
    const good=period>0&&row.beats[j]<=at&&Math.abs((b-a)/period-1)<=.04
    correct+=Number(good)
    n++
    if(changes.some(t=>a>=t&&a<t+2)){edited++;onEdit+=Number(good)}
  }
  let covered=0,span=0
  for(const s of r.segments){
    span+=s.end-s.start
    for(const [a,b,m] of row.bars){
      if(m===s.meter)covered+=Math.max(0,Math.min(s.end,b)-Math.max(s.start,a))
    }
  }
  return {id:k,title:r.title,category:r.category,correct,n,edited,onEdit,covered,span,
    beats:pair(r.beats,row.beats,.07),bars:pair(r.bars,row.downbeats,.07),
    audible:pair(r.beats.filter((_,i)=>r.accents[i]),row.beats,.07),
    changeBar:pair(changes,row.downbeats,.07),changeCrest:pair(changes,row.passes.slice(1),.15),
    pulse:pair(r.beats,row.passes.slice(1),.07),clock:row.passes.slice(1).map((t,j)=>t-row.crests[j+1]),
    observed:row.meter,expected:r.segments.map(s=>s.meter).join(' → ')}
}
function aggregate(rows){
  const total=k=>sum(rows,r=>r[k])
  const s=k=>summary(combine(rows.map(r=>r[k])))
  return {n:rows.length,beats:s('beats'),bars:s('bars'),audibleBeatRecall:s('audible').recall,
    tempoHits:total('correct'),intervals:total('n'),tempoAccuracy:total('correct')/total('n'),
    meterRatio:total('covered')/total('span'),changeDownbeats:s('changeBar'),changeRide:s('changeCrest'),
    nearChanges:total('edited'),nearTempo:total('edited')?total('onEdit')/total('edited'):null,
    precisionOnBeat:s('pulse').precision,schedule:offsets(rows.flatMap(r=>r.clock))}
}
for(const [version,path] of Object.entries(versions)){
  const {data}=JSON.parse(file(path))
  assert.equal(data.baseline,version==='previous')
  assert.equal(data.quick,version==='quick')
  assert.deepEqual(Object.keys(data.tracks).sort(),[...ids].sort())
  const rows=ids.map(k=>assess(k,data.tracks[k]))
  const total=aggregate(rows)
  const byCategory=Object.fromEntries([...new Set(rows.map(r=>r.category))].map(group=>[group,aggregate(rows.filter(row=>row.category===group))]))
  const items=rows.map(({id,title,category,observed,expected},i)=>({id,title,category,observed,expected,...aggregate([rows[i]])}))
  const {outliers,...control}=playability(data.tracks)
  out.versions[version]={total,byCategory,items,control,outliers,pipeline:data.pipeline}
  console.log(version,total.beats.f1,total.bars.f1,total.tempoAccuracy,total.meterRatio,total.changeRide.tp,total.schedule.p95,control.results.apex.rate)
}
save(dest,JSON.stringify(out,null,2)+'\n')
