/** Fixed-controller replay, with no chart adjustment between attempts.
 * Reference holds provide the LIST of intended presses. Pretend players
 * sometimes release early or late. Only observed signed feedback from
 * their first run may correct their next release. Launch inputs, buttons
 * and starting frames are identical across the three policies. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {deserialize} from 'node:v8'
import {seal,sha,unseal} from './inputs.mjs'
import {quantile,mean} from './metrics.mjs'
import {Ride} from '../../../src/physics.ts'
import {releases} from '../../../src/release.ts'
import {preflight} from '../../../src/prepare.ts'

function replay(chart,buttons){
 const r=new Ride(chart)
 const logger=releases(r)
 r.observeStep=logger.step
 let i=0
 const signal=new Uint8Array(Math.ceil(chart.duration*60))
 for(let frame=0;frame<signal.length;frame++){
   while(buttons[i]&&frame>=buttons[i].end)i++
   const dive=!!buttons[i]&&frame>=buttons[i].start&&frame<buttons[i].end
   signal[frame]=+dive
   r.advance((frame+1)/60,dive)
   r.events.length=0
 }
 const events=logger.finish()
 const offsets=events.filter(e=>e.offset!=null).map(e=>e.offset)
 const beats=events.filter(e=>e.beatOffset!=null).map(e=>e.beatOffset)
 return {input:sha(signal),events,summary:{offsets,beats,
   score:r.score,details:r.breakdown,missed:r.misses,landings:r.smoothLandings,
   inactive:buttons.filter(h=>h.edit&&!events.some(v=>Math.round(60*v.input)===h.end)).length,
   lifts:r.liftoffs,returns:r.liftLandings,actions:buttons.length,releases:events.length,
   paid:events.filter(e=>e.points>0).length,
   world:r.worldX,time:r.time}}
}
function adjust(buttons,fn){
 return buttons.map((b,i)=>{
   if(!b.edit)return b
   const top=(buttons[i+1]?.start??Infinity)-2
   return {...b,end:Math.min(top,Math.max(b.start+2,b.end+Math.round(fn(b,i))))}
 })
}
function evaluate(chart){
 const {holds,releases:events}=chart.plan.reference
 const byTime=new Map(events.map(e=>[e.input,e]))
 assert.equal(byTime.size,events.length)
 const plan=holds.map(h=>({start:Math.round(60*h.start),end:Math.round(60*h.end),
    edit:byTime.has(h.end)&&h.end<chart.duration-.22&&h.end-h.start>.28}))
 const exact=replay(chart,plan)
 assert.deepEqual(exact.events,events)
 // Same predictable sequence of early and late release errors for all
 // courses. No phase selection, score search or replay access to the song.
 const errors=[8,-7,7,-9,-8,6,9,-6]
 const naive=adjust(plan,(_,i)=>errors[i%errors.length])
 const before=replay(chart,naive)
 const pressed=new Map(before.events.map(e=>[Math.round(e.input*60),e.offset]))
 const corrected=adjust(naive,h=>{
    const d=pressed.get(h.end)
    return d==null?0:Math.min(10,Math.max(-10,-d*60))
 })
 const after=replay(chart,corrected)
 assert.deepEqual(after,replay(chart,corrected))
 const changes=corrected.filter((q,i)=>q.end!==naive[i].end).length
 const row=q=>({input:q.input,output:sha(JSON.stringify(q.events)),...q.summary})
 return {edited:plan.filter(b=>b.edit).length,changes,exact:row(exact),novice:row(before),review:row(after)}
}
function summarize(rows){
 const result={count:rows.length,higher:rows.filter(r=>r.review.score>r.novice.score).length,
   equal:rows.filter(r=>r.review.score===r.novice.score).length,
   changed:rows.reduce((s,r)=>s+r.changes,0),edited:rows.reduce((s,r)=>s+r.edited,0)}
 for(const k of ['exact','novice','review']){
   const values=rows.map(r=>r[k])
   const counts=Object.fromEntries(['score','missed','landings','inactive','lifts','returns','actions','releases','paid'].map(t=>
     [t,values.reduce((s,q)=>s+q[t],0)]))
   const stats=v=>({n:v.length,early:v.filter(d=>d<0).length,under30:v.filter(d=>Math.abs(d)<=.03).length,
     under70:v.filter(d=>Math.abs(d)<=.07).length,median:quantile(v),absMedian:quantile(v.map(Math.abs)),mae:mean(v.map(Math.abs))})
   result[k]={...counts,geometric:stats(values.flatMap(q=>q.offsets)),clock:stats(values.flatMap(q=>q.beats))}
 }
 return result
}
if(import.meta.main){
 const [root,dest,...filter]=process.argv.slice(2)
 const path=join(root,'index.json'),{rows}=unseal(path),result=[]
 for(const r of rows){
   if(filter.length&&!filter.includes(r.id)&&!filter.includes(r.set))continue
   const blob=file(join(root,r.id+'.obs'))
   assert.equal(sha(blob),r.sha)
   const chart=preflight(deserialize(blob))
   const detail=evaluate(chart)
   const geometry=sha(JSON.stringify(chart.plan.peaks))
   result.push({id:r.id,set:r.set,data:r.sha,geometry,...detail})
   console.log(r.id,detail.novice.score,detail.review.score,detail.exact.score,detail.changes,detail.edited)
 }
 const summary=summarize(result)
 const code=Object.fromEntries(['analysis','terrain','course','prepare','arrange','release','physics','scoring'].map(k=>[k,sha(file('src/'+k+'.ts'))]))
 seal(dest,{input:sha(file(path)),script:sha(file(new URL(import.meta.url))),code,result,summary})
 console.log(summary.count,summary.higher,summary.equal,summary.novice.geometric.absMedian,summary.review.geometric.absMedian)
}
