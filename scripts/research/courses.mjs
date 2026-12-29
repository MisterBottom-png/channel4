/** Pool only engineering measurements across public-domain transfers and
 * the project recordings. Musical references are intentionally absent.
 * Inputs must be the cold-run game and the hash-verified previous release. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { playability,sum,quantile } from '../statistics.mjs'
const [dir,out]=process.argv.slice(2)
const read=p=>JSON.parse(file(p)).data
const roots={previous:read('reports/previous.json'),game:read('reports/game.json')}
const sources=[
 ['Project',21,'previous','game'],
 ['1917 jazz',1,'livery-before-v4','archival-latest'],
 ['1925 blues',1,'stlouis-previous','stlouis-latest'],
 ['Bach piano',39,'piano-previous','piano-final'],
 ['String quartets',16,'quartet-previous','quartet-final'],
 ['Schubert piano',20,'schubert-previous','schubert-game']
]
const versions=['previous','game']
const collect={game:{},previous:{}}
const result={comments:'Cold browser runs. Timing against generated crest schedules only. No human label or interpretation of musical accuracy. Adjustable dimensions counted once per affected wave. Event losses require a revision after the initial plan.',groups:{},perTrack:{}}
const digestSet=new Set()
function stats(tracks){
  const r=playability(tracks)
  const {count,seconds,crests,interval,clock,safeguards,byType,lifts,results}=r
  const trials=count*Object.keys(results).length
  const finished=sum(Object.values(results),v=>v.completed)
  const pressed=r.perSong.map(x=>x.rate)
  const gaps=Object.values(tracks).flatMap(t=>t.controls.presses.slice(1).map((v,i)=>v-t.controls.presses[i]))
  const d=Object.values(tracks).map(x=>x.duration)
  const drift=Object.values(tracks).map(r=>r.policies.apex.crossings.slice(1).map((v,i)=>Math.abs(v-r.crests[i+1])*1e3))
  const early=results.early
  return {count,seconds,crests,interval,clock,lifts,finished,trials,
    firstPass:count-safeguards.retried,limits:safeguards,byType,results,
    lengths:[Math.min(...d),Math.max(...d)],medianRate:quantile(pressed),
    rateRange:[Math.min(...pressed),Math.max(...pressed)],gaps:{count:gaps.length,short:gaps.filter(v=>v<1.5-1e-8).length,
      equal:gaps.filter(v=>Math.abs(v-1.5)<=1e-8).length,
      median:quantile(gaps),minimum:Math.min(...gaps),p05:quantile(gaps,.05)},
    earlyTop:early.contacts.top,earlyTopLift:early.lifts.top,earlyMiss:early.miss,
    tracksWithMissing:drift.filter((a,i)=>a.length+1!==r.perSong[i].crests).length,
    tracksWithClockOutliers:drift.filter(a=>a.some(x=>x>70)).length,
    neutral:Object.values(tracks).filter(r=>r.pulse===0).length}
}
function report(name,x,y){
  const a=stats(x),b=stats(y)
  const ids=Object.keys(x)
  const delta=ids.map(k=>(y[k].policies.apex.presses-x[k].policies.apex.presses)*60/x[k].duration)
  const differences={lower:delta.filter(x=>x<0).length,equal:delta.filter(x=>x===0).length,higher:delta.filter(x=>x>0).length,median:quantile(delta)}
  result.groups[name]={previous:a,game:b,differences}
  console.log(name,b.count,+(b.seconds/60).toFixed(1),differences.lower,b.finished,b.trials,b.crests,b.limits.guardedWaves,b.limits.retried,b.limits.fallback,b.limits.suppressed,b.results.apex.clock.max)
}
for(const [group,n,prior,now] of sources){
  const sets={}
  for(const [idx,k] of versions.entries()){
    const data=group==='Project'?roots[k]:read(join(dir,(idx?now:prior)+'.json'))
    assert.equal(data.baseline,k==='previous')
    assert.ok(!data.quick&&!data.ablation)
    assert.equal(data.browser,roots[k].browser)
    assert.deepEqual(data.pipeline,roots[k].pipeline)
    assert.equal(Object.keys(data.tracks).length,n)
    for(const [id,t] of Object.entries(data.tracks)){
      assert.equal(Object.keys(t.policies).length,10)
      assert.ok(!collect[k][id]&&t.duration>0)
      collect[k][id]=t
    }
    sets[k]=data.tracks
  }
  assert.deepEqual(Object.keys(sets.previous),Object.keys(sets.game))
  for(const [id,y] of Object.entries(sets.game)){
    const x=sets.previous[id]
    assert.equal(x.audioSha256,y.audioSha256)
    assert.equal(x.duration,y.duration)
    assert.ok(!digestSet.has(y.audioSha256))
    digestSet.add(y.audioSha256)
    const detail={group,file:y.audioSha256,seconds:y.duration}
    for(const s of versions){
      const t=sets[s][id]
      const r=playability({[id]:t}),a=r.results.apex
      const changes=r.outliers.map(({key,...event})=>event)
      const byType=r.byType
      for(const row of Object.values(byType))assert.equal(row.total,row.aligned+row.shifted+row.unpaired)
      const sacrificed=t.links.filter(x=>x.removed||Math.abs(x.initial)<=.07&&x.status!=='aligned')
      assert.equal(sacrificed.length,sum(Object.values(byType),v=>v.sacrificed))
      detail[s]={...r.perSong[0],neutral:t.pulse===0,completed:sum(Object.values(r.results),v=>v.completed),
        earlyTop:r.results.early.contacts.top,earlyLift:r.results.early.lifts,score:a.points,hold:a.hold,
        triggers:r.clock,limits:r.safeguards,cues:byType,offGrid:changes,losses:sacrificed,removed:t.suppressed,failed:t.failures}
    }
    result.perTrack[id]=detail
  }
  report(group,sets.previous,sets.game)
}
assert.equal(digestSet.size,98)
report('All recordings',collect.previous,collect.game)
result.browser=roots.game.browser
result.files=digestSet.size
save(out,JSON.stringify(result,null,2)+'\n')
