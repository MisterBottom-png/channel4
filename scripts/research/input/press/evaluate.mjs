/** Input timing, score and contact metrics. The benchmark source and the
 * source hashes referenced here must agree with the shipping results. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { digest } from '../../../benchmark-bundle.mjs'
import { quantile,sum } from '../../../statistics.mjs'
const [path,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p))
const raw=read(path)
const all=read('reports/all-courses.json')
const total=all.groups['All recordings'].game
const rows=Object.entries(raw.items)
assert.equal(rows.length,total.count)
assert.equal(raw.browser,read('reports/game.json').data.browser)
for(const [p,h] of Object.entries(raw.hashes))assert.equal(digest(file(p)),h,p)
const policies=rows[0][1].rows.map(v=>v.key)
const report={name:'Upper limits on the frequency of control inputs. Fixed press deletion, no boosts or optimization.',
  hashes:raw.hashes,browser:raw.browser,recordings:rows.length,seconds:total.seconds,affected:[],bySong:{},policies:{},groups:{}}
let dropped=0,under=0,overLaunch=0,events=0
for(const [id,r] of rows){
  const ref=all.perTrack[id]
  const [basis,close,brief]=r.rows
  assert.equal(ref.file,r.sha)
  assert.ok(Math.abs(r.duration-ref.seconds)<1e-8)
  assert.equal(ref.game.score,basis.score)
  assert.equal(ref.game.crests,r.crests)
  assert.equal(ref.game.presses,basis.presses)
  assert.deepEqual(r.rows.map(x=>x.key),policies)
  const removed=r.affected.filter(x=>x.close)
  const before=r.affected.filter(x=>x.brief)
  assert.equal(basis.presses-close.presses,removed.length)
  assert.equal(basis.presses-brief.presses,before.length)
  events+=r.crests-1
  under+=removed.filter(x=>x.gap<1.5-1e-8).length
  dropped+=before.length
  overLaunch+=before.filter(x=>x.launch!==null).length
  assert.ok(r.residual<1e-5)
  for(const tap of removed){
    report.affected.push({id,set:ref.group,start:tap.start,holdMs:1000*(tap.end-tap.start),
      launch:tap.launch,gapMs:tap.gap*1000,tie:Math.abs(tap.gap-1.5)<=1e-8,
      previous:basis.score,after:close.score,clean:close.smooth-basis.smooth,
      perfect:close.perfect-basis.perfect,miss:close.misses-basis.misses,
      worst:close.worst,minGap:close.minGap})
  }
  report.bySong[id]={set:ref.group,duration:r.duration,presses:basis.presses,
    brief:before.length,overLaunch:before.filter(x=>x.launch!==null).length,
    crossings:r.crests-1,referenceResidual:r.residual,rows:{}}
  for(const v of r.rows){
    assert.ok(Math.abs(v.elapsed-r.duration)<1/120+1e-5)
    assert.equal(v.lifts,r.launches)
    assert.equal(v.scheduled,r.crests-1)
    assert.ok(v.liftError<1e3/120+1e-4)
    if(v.key.startsWith('gap'))assert.ok(v.minGap===null||v.minGap>Number(v.key.slice(3))-1e-8)
    report.bySong[id].rows[v.key]={presses:v.presses,hold:v.holdSeconds,score:v.score,fraction:basis.score?v.score/basis.score:null,
      missed:v.misses,tip:v.tip,perfect:v.perfect,clean:v.smooth,worst:v.worst,pass:v.within70ms,
      min:v.minGap,landings:v.landings}
  }
}
report.facts={under,equal:report.affected.length-under,brief:dropped,briefWithLaunch:overLaunch,events,
  worstResidual:Math.max(...rows.map(([,r])=>r.residual))}
assert.equal(total.gaps.short,under)
assert.equal(total.gaps.equal,report.facts.equal)
assert.equal(total.results.apex.clock.measured,events)
function summaries(entries){
  const seconds=sum(entries,([,x])=>x.duration)
  const first=entries.map(([,x])=>x.rows[0])
  const score=sum(first,v=>v.score)
  return Object.fromEntries(policies.map((k,i)=>{
    const one=entries.map(([,x])=>x.rows[i])
    const ratios=one.map((v,j)=>first[j].score?v.score/first[j].score:null).filter(Number.isFinite)
    const col=field=>sum(one,x=>x[field])
    const s={songs:one.length,seconds,presses:col('presses'),rate:60*col('presses')/seconds,held:col('holdSeconds')/seconds,
      minGap:Math.min(...one.map(x=>x.minGap??Infinity)),short:col('short'),equal:col('equal'),
      score:col('score'),fraction:col('score')/score,median:quantile(ratios),p10:quantile(ratios,.1),
      worse:ratios.filter(x=>x<1).length,better:ratios.filter(x=>x>1).length,unchanged:ratios.filter(x=>x===1).length,
      smooth:col('smooth'),perfect:col('perfect'),miss:col('misses'),landings:col('landings'),tip:col('tip'),
      scheduled:col('scheduled'),within70:col('within70ms'),lifts:col('lifts'),
      worst:Math.max(...one.map(x=>x.worst)),liftWorst:Math.max(...one.map(x=>x.liftError))}
    return [k,s]
  }))
}
report.policies=summaries(rows)
for(const set of Object.keys(all.groups)){
  const group=rows.filter(([id])=>all.perTrack[id].group===set)
  if(group.length)report.groups[set]=summaries(group)
}
for(const [k,v] of Object.entries(report.policies)){
  console.log(k,v.presses,+v.rate.toFixed(2),+v.fraction.toFixed(4),v.miss,v.tip,v.worse,v.better)
}
console.log(report.facts)
save(dest,JSON.stringify(report,null,2)+'\n')
