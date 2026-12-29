/** Trace the pulse-level discrepancy on a fixed set of recordings.
 * One-to-one reference scoring. There is no cross-dataset aggregate, no
 * fitting of the reference phase, and no "better of" selection. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save,readdirSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { combine,pair,summary } from '../../score.mjs'
import { decodeEvidence } from '../../../src/music/tracker.ts'
const [dir,library,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const main=read('reports/game.json')
const rolling=read('reports/tactus/models.json')
const results={method:'Diagnostic by stage, ±70 ms on the same references. Python small0 logits for both intermediate decoders. Production game uses the packed WASM model.',groups:{}}
assert.equal(main.data.pipeline['src/music/tracker.ts'],digest(file('src/music/tracker.ts')))
const trial=id=>read(join(dir,id+'.json')).data
const keys=read(join(dir,'piano-truth.json'))
assert.equal(rolling.hash,digest(file(join(dir,'piano-truth.json'))))
const fields=['official','decoded','live']
const labels={}
for(const {key,ref} of main.labelled){
  labels[key]={start:-1,openEnd:ref.pulseEnd,beats:ref.beats,bars:ref.downbeats,audio:ref.audioSha256}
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
function score(data,ids,folder,type){
  assert.deepEqual(data.pipeline,main.data.pipeline)
  assert.ok(!data.baseline&&!data.quick&&!data.ablation)
  const rows=ids.map(id=>{
    const row=data.tracks[id]
    const ref=type==='piano'?keys[id]:labels[id]||archival(id,row.duration)
    if(ref.audio)assert.equal(ref.audio,row.audioSha256)
    const fn=join(library,folder,'predictions',id+'-small0')
    const py=read(fn+'.json')
    assert.ok(py.model==='small0'&&Math.abs(py.duration-row.duration)<.01)
    const buf=file(fn+'.logits')
    const x=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
    assert.equal(x.length%2,0)
    const decoded=decodeEvidence({beat:x.subarray(0,x.length/2),bar:x.subarray(x.length/2)})
    const keep=arr=>Array.from(arr).filter(t=>t>=0&&t<row.duration&&(ref.openEnd?t<ref.openEnd:t>=ref.start-.0700001&&t<=ref.end+.0700001))
    const play={id,path:row.tracking.path,agreement:row.tracking.agreement,quality:row.tracking.quality,
      bpm:row.bpm,neuralBpm:60/decoded.interval,modelHash:digest(buf)}
    const inputs={official:py,decoded:{beats:decoded.times,downbeats:decoded.downbeats},live:row}
    for(const source of fields){
      const o=inputs[source]
      const b=keep(o.beats),d=keep(o.downbeats)
      play[source]={beats:pair(ref.beats,b,.07),downbeats:pair(ref.bars,d,.07)}
    }
    return play
  })
  function reduce(list){
    const summaryFor=name=>{
      const beats=summary(combine(list.map(r=>r[name].beats)))
      const downbeats=summary(combine(list.map(r=>r[name].downbeats)))
      return {beats,downbeats,ratio:beats.detected/beats.reference}
    }
    const change=list.map(r=>summary(r.live.beats).f1-summary(r.decoded.beats).f1)
    return {count:list.length,gain:change.filter(v=>v>1e-8).length,loss:change.filter(v=>v< -1e-8).length,
      ...Object.fromEntries(fields.map(s=>[s,summaryFor(s)]))}
  }
  const all=reduce(rows)
  const byPath=Object.fromEntries([...new Set(rows.map(r=>r.path))].map(k=>[k,reduce(rows.filter(r=>r.path===k))]))
  const each=rows.map(({official,decoded,live,...meta},i)=>({...meta,...reduce([rows[i]])}))
  const falseExtra=item=>item.beats.detected-item.beats.tp
  const gap={
    extraDetections:all.live.beats.detected-all.decoded.beats.detected,
    matched:all.live.beats.tp-all.decoded.beats.tp,
    falseExtra:falseExtra(all.live)-falseExtra(all.decoded)
  }
  results.groups[type]={all,byPath,each,gap}
  console.log(type,all.count,'beat',...fields.map(f=>all[f].beats.f1.toFixed(4)),'bar',...fields.map(f=>all[f].downbeats.f1.toFixed(4)),gap)
}
score(trial('piano-final'),Object.keys(keys).filter(k=>keys[k].meter),'net','piano')
for(const group of ['reference','holdout'])score(main.data,main.labelled.filter(x=>x.group===group).map(x=>x.key),'',group)
score(trial('archival-latest'),['livery_stable_blues'],'pd','jazz')
score(trial('stlouis-latest'),['st_louis_blues'],'stlouis','blues')
for(const name of ['beats','downbeats']){
  assert.equal(rolling.models.small0.all[name].f1,results.groups.piano.all.official[name].f1)
  assert.equal(read('reports/piano.json').systems.current.all[name].f1,results.groups.piano.all.live[name].f1)
}
save(dest,JSON.stringify(results,null,2)+'\n')
