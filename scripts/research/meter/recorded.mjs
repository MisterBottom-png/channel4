/** Blind engine runs are joined to an independent clip-level meter class
 * only now, after the controls, course and audio clocks were recorded. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { playability,sum } from '../../statistics.mjs'
import { tables } from './evaluate.mjs'
import { pulseGroup } from './pulses.mjs'
const [root,prior,release,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const meta='scripts/research/meter/catalog.json'
const catalog=read(meta),{ids,hashes}=tables(root)
const keys=Object.keys(catalog).sort()
assert.equal(keys.length,6)
const raw={previous:read(prior).data,game:read(release).data}
const labels=keys.map(k=>ids.get(Number(k)))
assert.deepEqual(labels,[3,3,5,3,3,3])
const report={protocol:digest(file('scripts/research/meter/REAL.md')),catalog:digest(file(meta)),
  reference:hashes,browser:raw.game.browser,n:keys.length,
  experiment:'Full six FMA public-domain clips with Meter2800 listening labels. Numerator and grouping separately. The labels contain no timestamps.',
  recordings:keys.map((key,i)=>({key,artist:catalog[key].artist,genre:catalog[key].genre,meter:labels[i]}))}
function accuracy(guesses){
 const correct=guesses.filter((v,i)=>v===labels[i]).length
 const family=guesses.filter((v,i)=>v===labels[i]||v===6&&labels[i]===3||v===2&&labels[i]===4).length
 const byClass=Object.fromEntries([3,5].map(k=>{
   const n=labels.filter(v=>v===k).length
   const correct=guesses.filter((v,i)=>labels[i]===k&&v===k).length
   return [k,{correct,n,rate:correct/n}]
 }))
 return {correct,family,rate:correct/keys.length,balanced:sum(Object.values(byClass),v=>v.rate)/2,byClass}
}
report.constant=accuracy(keys.map(()=>3))
for(const [version,data]of Object.entries(raw)){
  const frozen=read('reports/'+version+'.json').data
  assert.deepEqual(data.pipeline,frozen.pipeline)
  assert.equal(data.browser,report.browser)
  assert.equal(data.browser,frozen.browser)
  assert.ok(!data.ablation&&!data.quick)
  assert.equal(!!data.baseline,version==='previous')
  assert.deepEqual(Object.keys(data.tracks).sort(),keys)
  const {perSong,seconds,crests,results,safeguards,byType}=playability(data.tracks)
  const measurements=[]
  for(const [i,key]of keys.entries()){
    const s=data.tracks[key],ref=report.recordings[i]
    assert.equal(s.path,key+'.mp3')
    assert.ok(['CC0 1.0 Universal','Public Domain'].includes(catalog[key].license))
    assert.equal(digest(file(join(root,'meter','waves',s.path))),catalog[key].sha256)
    assert.equal(s.audioSha256,catalog[key].sha256)
    assert.ok(s.duration>=29&&s.duration<31)
    assert.equal(s.duration,raw.previous.tracks[key].duration)
    if(version==='game')assert.equal(s.tracking.neural,true)
    const numerator=sign=>sign?Number(sign.split('/')[0]):null
    const time=sum(s.bars,([a,b,m])=>numerator(m)===ref.meter?Math.max(0,Math.min(s.duration,b)-Math.max(0,a)):0)
    assert.ok(time<=s.duration+.001)
    const ride=perSong.find(x=>x.key===key)
    const group=pulseGroup(s)
    const v={signature:s.meter,numerator:numerator(s.meter),observed:group,
      complete:Math.max(0,s.downbeats.length-1),coverage:time/s.duration,time,bpm:s.bpm,ride}
    measurements.push(v)
    ref[version]=v
    console.log(version,key,ref.meter,s.meter,group,v.complete,v.coverage.toFixed(3),ride.presses,ride.misses,ride.actual.onTime)
  }
  report[version]={
    n:keys.length,seconds,crests,apex:results.apex,safeguards,byType,
    completed:sum(Object.values(results),v=>v.completed),trials:keys.length*Object.keys(results).length,
    numerator:accuracy(measurements.map(v=>v.numerator)),observed:accuracy(measurements.map(v=>v.observed)),
    coverage:sum(measurements,v=>v.time)/seconds}
  const out=report[version]
  console.log(version,out.numerator.correct,out.observed.correct,out.coverage,out.completed,out.apex.rate,out.apex.clock.median)
}
save(dest,JSON.stringify(report,null,2)+'\n')
