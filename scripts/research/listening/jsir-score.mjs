/** Score clock controls only after nominal cycle forecasts are sealed.
 * Keep same-actor cycles separate from changes of soloist. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {unseal,seal,sha} from './inputs.mjs'
import {pair} from './metrics.mjs'
import {summary} from './boundaries-score.mjs'
import {bars} from './jsir-clock.mjs'
const [root,src,dest]=process.argv.slice(2)
const {rows,metadata}=unseal(src)
const meta=file(join(root,'metadata-clean.json'))
assert.equal(sha(meta),metadata)
const md=JSON.parse(meta)
const marks=[]
const counts={solo:0,extended:0,cyclesWithin:0,soloChange:0,headChange:0,musicianChange:0,uncovered:0}
const data=rows.map(({id,seconds,group,period,clock,sets},i)=>{
 const tag=md[i].id
 const raw=file(join(root,'beats',tag+'.txt'))
 assert.equal(clock,sha(raw))
 const times=bars(raw).map(b=>b.start)
 const annotation=file(join(root,'structure',tag+'.csv'))
 marks.push(sha(annotation))
 const events=annotation.toString().trim().split(/\r?\n/).slice(1).filter(Boolean).map(s=>{
   const at=s.indexOf(','),time=Number(s.slice(0,at)),[kind,player]=s.slice(at+1).toLowerCase().replaceAll('"','').trim().split(':')
   assert.ok(Number.isFinite(time)&&at>0)
   return {time,kind,player}
 })
 const truth=[],classes=[]
 for(const [j,e] of events.entries()){
    if(e.time>0&&e.time<seconds&&e.time!==truth.at(-1)){
      const a=events[j-1]
      const solo=a?.kind==='solo'&&e.kind==='solo'
      const handover=solo&&a.player&&e.player&&a.player!==e.player
      const head=a?.kind==='head'||e.kind==='head'
      if(solo)counts.soloChange++
      if(handover)counts.musicianChange++
      if(head)counts.headChange++
      if(e.time<times[0]||e.time>times.at(-1))counts.uncovered++
      truth.push(e.time)
      classes.push(handover?'handover':solo?'solo':head?'head':'other')
    }
    if(e.kind==='solo'){
      const end=events[j+1]?.time??seconds
      const number=times.filter(t=>t>=e.time-.025&&t<end-.025).length
      counts.solo++
      // Count complete nominal spans without converting a 1-bar
      // variation or pickup into a second full rotation.
      const k=Math.max(0,Math.floor((number+.025)/period)-1)
      if(k>0)counts.extended++
      counts.cyclesWithin+=k
    }
 }
 return {id,group,seconds,sets,truth,classes}
})
const result=summary(data,'cycle')
const sectionChanges={}
for(const [method,r] of Object.entries(result.measures)){
 const sub=sectionChanges[method]=[]
 for(const window of [.5,3]){
   const tp={handover:0,solo:0,head:0,other:0}
   for(const a of data)for(const m of pair(a.truth,a.sets[method],window).matches)tp[a.classes[m.i]]++
   sub.push(tp)
 }
 console.log(method,r.inner.half.hits,r.inner.half.detected,r.inner.half.reference,
   ...['inner','full'].flatMap(b=>[r[b].half,r[b].three].map(s=>s.f1.toFixed(5))),sub.map(x=>x.handover))
}
console.log(counts)
seal(dest,{dataset:'JSIR bar-clock diagnostic only',license:'Lee and Jeong, JSIR (2026), CC BY-SA 4.0',
 code:sha(file(new URL(import.meta.url))),predictions:sha(file(src)),reference:sha(JSON.stringify(marks)),counts,sectionChanges,...result})
