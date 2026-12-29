/** Score the decision to use a clock when the spectral estimate abstains.
 * The label join happens after the browser has finished every trial. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { combine,pair,summary } from '../../score.mjs'
import { playability,sum } from '../../statistics.mjs'
const [root,dest,library=join(root,'research')]=process.argv.slice(2)
const read=p=>JSON.parse(file(p))
const tmp=name=>read(join(root,name+'.json'))
const candidates=tmp('schubert-labels')
const context={...tmp('quartet-labels'),...tmp('piano-truth')}
const freeze=digest(file('scripts/research/free/tracker.txt'))
const shipping=read('reports/game.json').data.pipeline
const model=read('reports/previous.json').data.pipeline
const tested={...shipping,'src/music/tracker.ts':freeze}
const bundle=(path,kind)=>{
  const d=tmp(path).data
  assert.ok(!d.quick&&!d.ablation)
  assert.deepEqual(d.pipeline,kind==='previous'?model:kind==='free'?tested:shipping)
  return d.tracks
}
const collection=(scope,keys)=>Object.fromEntries(keys.map(name=>[name,bundle(scope+'-'+name,name)]))
const tests=collection('schubert',['previous','game','free'])
const noise=collection('unmetered',['game','free'])
const example=bundle('unclocked-free','free')
const diagnose={...bundle('piano-final','game'),...bundle('quartet-final','game')}
const names=Object.keys(candidates)
assert.equal(names.length,20)
const diagnostics=Object.keys(example)
assert.deepEqual(diagnostics,Object.keys(diagnose).filter(k=>diagnose[k].pulse===0))
const exercise={game:Object.fromEntries(diagnostics.map(k=>[k,diagnose[k]])),free:example}
const labels=digest(file(join(root,'schubert-labels.json')))
const out={protocol:digest(file('scripts/research/free/PROTOCOL.md')),candidate:freeze,labels,transfers:[],controls:{},sets:{}}
for(const [id,r] of Object.entries(candidates)){
  assert.equal(tests.game[id].audioSha256,r.audio)
  for(const [p,h] of [['reference/'+id+'.csv',r.annotation],['waves/'+id+'.wav',r.audio]])assert.equal(digest(file(join(library,'schubert',p))),h)
  const {work,movement,audio,annotation,scale}=r
  out.transfers.push({id,work,movement,audio,annotation,scale,anchors:r.direct.length,count:r.beats.length})
}
const sample=read('reports/free/noise.json')
for(const [id,h] of Object.entries(sample)){
  for(const table of Object.values(noise))assert.equal(table[id].audioSha256,h)
  const flat=x=>({pulse:x.pulse,path:x.tracking.path,meter:x.meter,bars:x.downbeats.length,
    crests:x.crests.length,attempts:x.attempts,fallback:x.fallback,suppressed:x.suppressed.length,
    complete:Object.values(x.policies).filter(v=>v.completed).length})
  out.controls[id]={game:flat(noise.game[id]),free:flat(noise.free[id]),same:JSON.stringify(noise.game[id].beats)===JSON.stringify(noise.free[id].beats)}
}
const grid=(track,r)=>{
  const valid=a=>a.filter(t=>t>=r.start-.0700001&&t<=r.end+.0700001)
  const pulses=valid(track.beats),passes=valid(track.passes.slice(1))
  const abstain=track.pulse===0
  return {beat:pair(r.beats,pulses,.07),reported:pair(r.beats,abstain?[]:pulses,.07),
    direct:pair(r.direct,pulses,.07),board:pair(r.beats,passes,.07),free:abstain,quality:track.tracking?.quality||0}
}
const summarize=rows=>({count:rows.length,neutral:sum(rows,r=>+r.free),
  ...Object.fromEntries(['beat','reported','direct','board'].map(k=>[k,summary(combine(rows.map(r=>r[k]))) ]))})
const changed=(a,b)=>a.pulse===0&&b.pulse>0
for(const [name,systems,notes] of [['motivating',exercise,context],['independent',tests,candidates]]){
  const ids=Object.keys(systems.game)
  const recovered=ids.filter(k=>changed(systems.game[k],systems.free[k]))
  const same=ids.filter(k=>JSON.stringify(systems.game[k].beats)===JSON.stringify(systems.free[k].beats))
  const d=out.sets[name]={systems:{},recovered,same,remaining:ids.filter(k=>systems.free[k].pulse===0)}
  for(const [v,dict] of Object.entries(systems)){
    assert.deepEqual(ids,Object.keys(dict))
    const rows=ids.map(k=>{
      const r=dict[k]
      assert.equal(r.audioSha256,systems.game[k].audioSha256)
      return grid(r,notes[k])
    })
    const total=summarize(rows)
    const recoveredOnly=recovered.length?summarize(rows.filter((_,i)=>recovered.includes(ids[i]))):null
    const each=Object.fromEntries(ids.map((k,i)=>[k,{...summarize([rows[i]]),quality:rows[i].quality}]))
    const y=playability(dict)
    const player=y.results.apex,g=y.safeguards
    const safety={player,adjustments:g,crests:y.crests,dispatch:y.byType,finished:sum(Object.values(y.results),x=>x.completed),cases:ids.length*Object.keys(y.results).length}
    assert.equal(safety.finished,safety.cases)
    d.systems[v]={total,recoveredOnly,safety,each}
    console.log(name,v,total.neutral,total.beat.f1,total.reported.f1,total.direct.recall,total.board.precision,player.rate,g.fallback)
  }
  const {game:a,free:b}=d.systems
  d.improved=b.total.beat.f1>a.total.beat.f1&&b.total.board.precision>a.total.board.precision
  d.lost=recovered.filter(k=>b.each[k].beat.f1<a.each[k].beat.f1-.05||b.each[k].board.precision<a.each[k].board.precision-.05)
  d.guardLoss=ids.filter(k=>systems.free[k].fallback&&!systems.game[k].fallback||systems.free[k].suppressed.length>systems.game[k].suppressed.length)
  d.extra=ids.filter(k=>!recovered.includes(k)&&!same.includes(k))
  console.log(name,'recovered',recovered,'losses',d.lost,'guard',d.guardLoss,'extra',d.extra)
}
const refuse=[]
const {independent:x,motivating:m}=out.sets
if(x.recovered.length<2)refuse.push('Fewer than two independent recoveries')
if(!x.improved)refuse.push('The new-sample aggregate did not improve both pulse and crossing accuracy')
if(!m.improved)refuse.push('Both metrics did not improve on the motivating sample')
if(x.lost.length||m.lost.length)refuse.push('At least one recovered case lost over five points')
if(x.guardLoss.length||m.guardLoss.length)refuse.push('A new fallback or suppressed launch appeared')
if(x.extra.length||m.extra.length)refuse.push('An ineligible recording changed')
const falseHits=Object.entries(out.controls).filter(([id,r])=>changed(r.game,r.free)).map(([id])=>id)
if(falseHits.length)refuse.push('A negative control gained a pulse')
if(Object.values(out.controls).some(v=>v.free.complete!==10||v.free.fallback&&!v.game.fallback))refuse.push('A negative control failed a safety check')
out.decision={eligible:!refuse.length,refuse,falseHits}
console.log(out.decision)
save(dest,JSON.stringify(out,null,2)+'\n')
