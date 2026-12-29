/** Check the phase hypothesis over two sets of generated clock signals.
 * Original diagnostics and the new counterexamples are kept separate. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { digest } from '../../benchmark-bundle.mjs'
import { pair,combine,summary } from '../../score.mjs'
import { playability,sum } from '../../statistics.mjs'
const [truth,prior,trial,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const sha=digest(file(truth))
const universe={'68df59f7fe7b2a856b5b72481fba524c440fd3885d8c4b4920a939a0ff7eaf0e':'development',
  'abef221d82604bc2ee256b78d014a9794d93f2d745942d77e19f4a9a39fa9d0d':'extra'}
const set=universe[sha]
assert.ok(set)
const diff=read('reports/signals.json')
assert.ok(diff.targets===18)
const labels=read(truth)
const keys=Object.keys(labels)
const systems={before:read(prior).data,candidate:read(trial).data}
const old=systems.before.pipeline,next=systems.candidate.pipeline
const changes=Object.keys(old).filter(k=>old[k]!==next[k])
assert.deepEqual(changes,['src/music/measure.ts'])
assert.equal(next[changes[0]],digest(file('scripts/research/phase/measure.txt')))
const data={set,sha,browser:systems.before.browser,source:old,changes,tested:keys.length,
  changedBars:[],changedCrests:[],systems:{}}
for(const [version,input] of Object.entries(systems)){
  assert.equal(input.browser,data.browser)
  assert.ok(!input.baseline&&!input.quick&&!input.ablation)
  const rows=keys.map(key=>{
    const ref=labels[key]
    const before=systems.before.tracks[key],row=input.tracks[key]
    assert.equal(row.audioSha256,ref.sha256||ref.audio)
    assert.deepEqual(row.beats,before.beats)
    if(version==='candidate'){
      if(JSON.stringify(row.downbeats)!==JSON.stringify(before.downbeats))data.changedBars.push(key)
      if(JSON.stringify(row.crests)!==JSON.stringify(before.crests))data.changedCrests.push(key)
    }
    const group=ref.kind||ref.category
    const meters=ref.segments||[{start:ref.bars[0],end:ref.length,meter:ref.signature}]
    let time=0,covered=0
    for(const segment of meters){
      time+=segment.end-segment.start
      for(const [a,b,m] of row.bars)if(m===segment.meter)covered+=Math.max(0,Math.min(segment.end,b)-Math.max(segment.start,a))
    }
    return {key,group,beat:pair(ref.beats,row.beats,.07),bar:pair(ref.bars,row.downbeats,.07),
      board:pair(ref.bars,row.passes.slice(1),.15),covered,time}
  })
  const roll=items=>({n:items.length,beat:summary(combine(items.map(r=>r.beat))),bar:summary(combine(items.map(r=>r.bar))),
    board:summary(combine(items.map(r=>r.board))),meter:sum(items,r=>r.covered)/sum(items,r=>r.time)})
  const total=roll(rows)
  const groups=Object.fromEntries([...new Set(rows.map(r=>r.group))].map(group=>[group,roll(rows.filter(r=>r.group===group))]))
  const items=Object.fromEntries(rows.map(row=>[row.key,roll([row])]))
  const riding=playability(input.tracks)
  const result={total,groups,items,controller:riding.results.apex,
    finished:sum(Object.values(riding.results),r=>r.completed),required:riding.count*Object.keys(riding.results).length,
    safeguards:riding.safeguards,decisions:riding.byType}
  assert.equal(result.finished,result.required)
  data.systems[version]=result
  console.log(version,total.beat.f1,total.bar.f1,total.meter,total.board.precision)
  console.log(Object.entries(groups).map(([k,x])=>k+'='+x.bar.f1.toFixed(3)).join(' '))
}
console.log('Different downbeats',data.changedBars,'Different crests',data.changedCrests)
if(set==='extra'){
  const {before:x,candidate:y}=data.systems
  const drops=['bright','bass','strong','shifted'].filter(k=>y.groups[k].bar.f1<x.groups[k].bar.f1-.02)
  data.assessment={improved:y.total.bar.f1>x.total.bar.f1,lossExceedsTwoPoints:drops}
  console.log(data.assessment)
}
save(dest,JSON.stringify(data,null,2)+'\n')
