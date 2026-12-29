/** Layout and timing only. Read downbeat times, numerators and denominators.
 * No recording, note data or artist metadata. The test stops at the last
 * dated bar boundary and never estimates the length of the last measure. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save,readdirSync as ls,mkdirSync,mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { steady } from '../../../tests/helpers.ts'
import { preflight } from '../../../src/prepare.ts'
import { Ride } from '../../../src/physics.ts'
import { frozen,digest } from '../../benchmark-bundle.mjs'
import { quantile,offsets,sum } from '../../statistics.mjs'
import { pair } from '../../score.mjs'
const [path,dest]=process.argv.slice(2)
const root=join(path,'parsed_beats')
const read=p=>JSON.parse(file(p,'utf8'))
const sha=digest(file(join(path,'timing.tgz')))
assert.equal(sha,'b19a39bb2dfc27054fdd2406f3d496258f13c712575896da3634aa42e0260727')
const pack=read('reports/game.json').data.pipeline
for(const [p,h] of Object.entries(pack))assert.equal(digest(file(p)),h,p)
const source=ls(root).filter(x=>x.endsWith('.json')).sort().map(k=>read(join(root,k)).measures.map(
  ({downbeat_sec,time_sig_num,time_sig_den})=>[downbeat_sec,time_sig_num,time_sig_den]))
assert.equal(source.length,114)
assert.equal(sum(source,x=>x.length),14148)
const versions=['previous','plain','game','changes']
const project=mkdtempSync(join(tmpdir(),'sundrift-timing-maps-'))
const ratio=(x,n)=>n?x/n:null
function prepareMap(map,kind){
  const origin=map[0][0],duration=map.at(-1)[0]-origin
  const chart=steady(120,duration)
  const beats=[],bars=[],tempo=[],changes=[]
  const signature=[]
  let prev='',delta=0
  for(let i=0;i<map.length-1;i++){
    const [absolute,n,d]=map[i]
    const start=absolute-origin,end=map[i+1][0]-origin
    assert.ok(start<end&&n>0&&Number.isInteger(n)&&[4,8,16].includes(d))
    const key=n+'/'+d
    if(i>0&&prev!==key)changes.push(start)
    signature.push(key)
    prev=key
    const meter={numerator:n,denominator:d,pulses:n,groups:[n],confidence:1}
    bars.push({start,end,beat:beats.length,meter})
    delta=(end-start)/n
    for(let j=0;j<n;j++){
      const time=start+j*delta
      beats.push(time)
      tempo.push({time,bpm:60/delta,confidence:1})
    }
  }
  for(let i=0;i<24||beats.at(-1)<duration+6;i++)beats.push(duration+i*delta)
  chart.bpm=quantile(tempo.map(x=>x.bpm))
  chart.tempo=tempo
  chart.beats=Float32Array.from(beats)
  chart.accent=chart.beats.map(()=>.3)
  chart.meter=bars[0].meter
  chart.bars=kind==='plain'?[]:bars
  chart.downbeats=Float32Array.from(chart.bars,b=>b.start)
  if(kind==='changes'){
    const first=chart.sections[0]
    chart.sections=[0,...changes].map((start,i)=>({...first,start,end:changes[i]??duration,novelty:i?.5:0}))
  }
  return {chart,bars:bars.map(b=>b.start),changes,signature}
}
const fraction=r=>ratio(r.hits,r.crests)
function annotate(dst,k){
  return dst[k]??={crests:0,hits:0,measures:0,changes:0,caught:0}
}
function verify(kind,make,Rider){
  const elapsed=[],meters={},songs=[],failures=[]
  for(const [index,map] of source.entries()){
    const {chart,bars,changes,signature}=prepareMap(map,kind)
    const duration=chart.duration
    const id=digest(JSON.stringify(map))
    const trial={id,seconds:duration,measures:bars.length,changes:changes.length}
    try{
      const data=make(chart)
      const {peaks,audit,guards,smoothing}=data.plan
      const r=new Rider(data)
      const targets=r.course.arcs.filter(x=>x.dy<0&&x.start>0&&x.start<duration)
      const passes=[]
      let presses=0,held=false,lifts=0
      const remaining=()=>{const t=targets[passes.length];return (r.course.arc?.(t.index)??t).x-r.x}
      for(let f=0;f<Math.ceil(duration*60);f++){
        const d=r.grounded?r.course.at(r.x).slope<0:r.vy<0
        if(d&&!held)presses++
        held=d
        const time=r.time
        const before=passes.length<targets.length?remaining():0
        r.advance((f+1)/60,d)
        if(passes.length<targets.length&&remaining()<=0){
          const frac=before>0?before/(before-remaining()):0
          passes.push(time+frac*(r.time-time))
        }
        for(const e of r.events)if(e.type==='drop')lifts++
        r.events.length=0
        if(!Number.isFinite(r.x+r.y+r.angle+r.vx+r.vy)||r.vx<=0||r.height< -1e-6)throw Error('Motion invalid')
      }
      const errors=passes.map((t,i)=>(t-targets[i].start)*1e3)
      const matched=pair(bars.slice(1),passes,.07).matches
      const change=pair(changes,passes,.15).matches
      const lookup=new Map(matched.map(x=>[x.detected,bars.indexOf(x.reference)]))
      let j=0
      const detected=new Set(change.map(x=>x.reference))
      for(const [i,t] of bars.entries()){
        const cell=annotate(meters,signature[i])
        cell.measures++
        if(changes.includes(t))cell.changes++
        if(detected.has(t))cell.caught++
      }
      for(const t of passes){
        while(j+1<bars.length&&t>=bars[j+1])j++
        const cell=annotate(meters,signature[lookup.get(t)??j])
        cell.crests++
        if(lookup.has(t))cell.hits++
      }
      const waves=peaks.filter(x=>x.start>=0&&x.start<duration).length
      assert.equal(waves,targets.length+1)
      const lost=kind==='changes'?changes.filter(t=>audit.initial.some(x=>Math.abs((x.start??x)-t)<.07)&&!peaks.some(x=>Math.abs(x.start-t)<.07)).length:0
      elapsed.push(...errors)
      songs.push({...trial,finished:Math.abs(r.time-duration)<=1/120+1e-5,waves,crests:targets.length,passes:passes.length,
        hits:matched.length,caught:change.length,within:errors.filter(t=>Math.abs(t)<=70).length,
        presses,clean:r.smoothLandings,miss:r.misses,lifts,worst:Math.max(0,...errors.map(Math.abs)),
        adjusted:new Set(guards.map(x=>x.time)).size,retried:+(audit.attempts>1),smoothed:+(smoothing>0),lost,
        fallback:+audit.fallback,regular:Number(!!data.plan.regularGrid)})
    }catch(error){failures.push({...trial,message:String(error)})}
    if((index+1)%24===0)console.log(kind,index+1,'errors',failures.length)
  }
  const stat=Object.fromEntries(['seconds','measures','changes','waves','crests','passes','hits','caught','within','presses','clean','miss','lifts','adjusted','retried','smoothed','lost','fallback','regular'].map(key=>[key,sum(songs,x=>x[key])]))
  const rate=60*stat.presses/stat.seconds
  const complete=songs.filter(x=>x.finished).length
  const aggregate={...stat,complete,rate,onBar:fraction(stat),onChange:ratio(stat.caught,stat.changes),clock:offsets(elapsed.map(t=>t/1000))}
  for(const v of Object.values(meters)){v.onBar=fraction(v);v.onChange=ratio(v.caught,v.changes)}
  console.log(kind,complete,stat.measures,stat.changes,stat.presses,stat.crests,stat.hits,stat.caught,stat.miss,aggregate.clock.median,failures[0]?.message)
  return {aggregate,meters,songs,failures}
}
try{
  for(const [rel,content] of Object.entries(frozen())){
    const p=join(project,rel);mkdirSync(dirname(p),{recursive:true});save(p,content)
  }
  const earlier=await import(pathToFileURL(join(project,'src/prepare.ts')))
  const old=await import(pathToFileURL(join(project,'src/physics.ts')))
  const data={sha,source:'Uncommon Meter Beat Dataset · numeric clocks only · 318d1f23b953c6e4329e9f4e21092a5f5a170aee',files:source.length,
    unique:new Set(source.map(x=>digest(JSON.stringify(x)))).size,protocol:digest(file('scripts/research/odd-grid/PROTOCOL.md')),
    labels:sum(source,m=>m.length),signatures:new Set(source.flatMap(m=>m.map(x=>x[1]+'/'+x[2]))).size,versions:{}}
  for(const kind of versions)data.versions[kind]=verify(kind,kind==='previous'?earlier.preflight:preflight,kind==='previous'?old.Ride:Ride)
  save(dest,JSON.stringify(data,null,2)+'\n')
  if(Object.values(data.versions).some(v=>v.failures.length))process.exitCode=1
}finally{rmSync(project,{force:true,recursive:true})}
