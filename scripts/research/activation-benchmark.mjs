/** Independent GTZAN test of the game's *activation decoder*, not its audio
 * front end. See RESEARCH.md for exact data and what this can establish.
 * This uses published numerical results only. Never fetches audio.
 */
import { readFileSync as file, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { decodeEvidence } from '../../src/music/tracker.ts'
import { grouping } from './grouping.mjs'
import { pair,combine,summary } from '../score.mjs'
const root=process.argv[2]||'research'
const metadata=join(root,'human/gtzan/annotations/beats')
const md=join(root,'md/results/gtzan/run1')
function read(path){
  const txt=file(path,'utf8').trim()
  const rows=txt?txt.split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number)):[]
  return {beat:rows.map(x=>x[0]),bar:rows.filter(x=>x[1]===1).map(x=>x[0])}
}
function arrays(name){
  const data=file(join(md,'activations',name+'.npy'))
  const offset=data[6]===1?10+data.readUInt16LE(8):12+data.readUInt32LE(8)
  const h=data.subarray(0,offset).toString('ascii')
  if(!h.includes("'<f4'")||!h.includes('False')||!h.includes('(2, '))throw Error('Unexpected npy layout: '+name)
  const a=new Float32Array(new Uint8Array(data.subarray(offset)).buffer)
  return {beat:a.slice(0,a.length/2),bar:a.slice(a.length/2)}
}
function cycle(track){
  const histogram=new Map()
  for(let i=1;i<track.bar.length;i++){
    const n=track.beat.filter(t=>t>=track.bar[i-1]-.001&&t<track.bar[i]-.001).length
    histogram.set(n,(histogram.get(n)||0)+1)
  }
  return [...histogram].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]
}
// Replicate Beat This!'s published minimal postprocessor on the *same*
// released logits. This isolates decoding from iterative model differences.
function simple({beat,bar}){
  function peaks(x){
    const out=[]
    let m=-Infinity,count=0
    for(let i=0;i<x.length;i++){
      if(x[i]<=0)continue
      let ok=true
      for(let j=Math.max(0,i-3);j<=i+3&&j<x.length;j++)if(x[j]>x[i])ok=false
      if(!ok)continue
      if(i-m<=1)m+=(i-m)/++count
      else {if(count)out.push(m/50);m=i;count=1}
    }
    if(count)out.push(m/50)
    return out
  }
  const b=peaks(beat),d=peaks(bar)
  const snapped=b.length?d.map(t=>b.reduce((x,y)=>Math.abs(t-y)<Math.abs(t-x)?y:x)):d
  return {beat:b,bar:Array.from(new Set(snapped))}
}
const tracks=[]
for(const path of readdirSync(metadata).filter(x=>x.endsWith('.beats')).sort()){
  const name=path.replace(/\.beats$/,'')
  const e=arrays(name)
  const game=decodeEvidence(e)
  // Read annotations *after* predictions. Keep timestamps in seconds.
  const truth=read(join(metadata,path))
  const original=read(join(md,'predictions',name+'.beats.txt'))
  const model={beat:[...game.times],bar:[...game.downbeats]}
  tracks.push({name,genre:name.split('_')[1],truth,original,model,minimal:simple(e),repairs:game.repairs,
    inferred:game.cycle?.pulses||null})
}
const kinds=['original','minimal','model']
function run(set,from=0){
  const result={count:set.length,repairs:set.reduce((s,x)=>s+x.repairs,0)}
  const avail=set.filter(x=>x.truth.bar.length>0)
  result.hasBars=avail.length
  for(const kind of kinds){
    const row={}
    for(const field of ['beat','bar']){
      const pairs=(field==='beat'?set:avail).map(t=>{
        const times=x=>x[field].filter(v=>v>=from)
        return pair(times(t.truth),times(t[kind]),.07)
      })
      const score=summary(combine(pairs))
      score.macro=pairs.reduce((s,p)=>s+summary(p).f1,0)/pairs.length
      row[field]=score
    }
    const group=avail.filter(t=>t.truth.bar.length>=2)
    row.meter={correct:group.filter(t=>cycle(t.truth)===cycle(t[kind])).length,total:group.length}
    if(kind==='model'){
      const calls=group.filter(t=>t.inferred)
      row.meter.posterior={correct:calls.filter(t=>t.inferred===cycle(t.truth)).length,called:calls.length}
    }
    result[kind]=row
  }
  return result
}
const byGenre=Object.fromEntries([...new Set(tracks.map(x=>x.genre))].map(genre=>[genre,run(tracks.filter(t=>t.genre===genre))]))
const results={decoderHash:createHash('sha256').update(file('src/music/tracker.ts')).digest('hex'),
  input:'MD-BeatThis GTZAN run1 released frame logits. Component test, no audio.',
  reference:'CPJKU/beat_this_annotations v1.1 GTZAN, full excerpts, one-to-one ±70 ms.',
  all:run(tracks),skipFirstFiveSeconds:run(tracks,5),byGenre,grouping:grouping(tracks,cycle)}
console.table(Object.fromEntries(Object.entries({all:results.all,...byGenre}).map(([name,r])=>[name,{
  n:r.count,bars:r.hasBars,before:+r.original.beat.f1.toFixed(4),beat:+r.model.beat.f1.toFixed(4),
  simple:+r.minimal.beat.f1.toFixed(4),simpleBar:+r.minimal.bar.f1.toFixed(4),
  beforeBar:+r.original.bar.f1.toFixed(4),bar:+r.model.bar.f1.toFixed(4),
  grouping:r.model.meter.correct+'/'+r.model.meter.total
}])))
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(results,null,2)+'\n')
if(process.argv[4]){
  const { crossCheck }=await import('./meter/evaluate.mjs')
  crossCheck(root,tracks,cycle,run,results,process.argv[4])
}
