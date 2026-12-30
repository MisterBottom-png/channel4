/** Fresh transfer control with a SUPPLIED bar clock and metadata. No
 * recording, chord list, structure marks or tune-specific rule. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {seal,sha} from './inputs.mjs'
import {quantile} from './metrics.mjs'
import {blocks} from '../../../src/music/blocks.ts'

export function bars(raw){
  const events=raw.toString().trim().split(/\r?\n/).filter(Boolean).map(s=>s.trim().split(/\s+/).map(Number))
  const measures=[]
  for(const [t,h] of events){
    if(h===1)measures.push({start:t,deltas:[]})
    const bar=measures.at(-1)
    if(bar)bar.deltas.push(t)
  }
  return measures
}
function predict(measures,w,seconds){
  const observed=measures.filter(m=>m.start>=0&&m.start<seconds)
  const n=observed.length
  const data=observed.slice(0,-1).map(({start,deltas},i)=>{
    const end=observed[i+1].start
    const length=end-start
    const count=deltas.length
    const step=Math.max(.035,length/count)
    const pulses=deltas.map((t,j)=>((deltas[j+1]??end)-t)/step)
    const irregular=Math.sqrt(pulses.reduce((s,v)=>s+(v-1)**2,0)/count)
    return {start,count,step,irregular}
  })
  const times=observed.map(m=>m.start)
  function repeat(d){return times.filter((t,i)=>i>0&&i%d===0)}
  const cycle=repeat(w)
  const half=repeat(Math.max(1,Math.round(w*.5)))
  const uniform=cycle.map((_,i)=>seconds*(i+1)/(cycle.length+1))
  const tree=blocks(data.length,(i,j)=>{
    const a=data[i],b=data[j]
    return Math.exp(-Math.abs(a.count-b.count)-Math.abs(Math.log(a.step/b.step))*3-
      1.5*Math.abs(a.irregular-b.irregular))
  })
  const picked=tree.segment(1.46,3)
  const texture=picked.map(i=>times[i])
  const agree=cycle.filter(t=>texture.some(q=>Math.abs(q-t)<=1.35))
  return {sets:{empty:[],uniform,half,cycle,texture,agree},first:times[0]??null,last:times.at(-1)??null,
     step:quantile(data.map(d=>d.step)),observed:n}
}
if(import.meta.main){
 const [root,dest]=process.argv.slice(2)
 const md=file(join(root,'metadata-clean.json'))
 const metadata=JSON.parse(md)
 assert.equal(metadata.length,267)
 const rows=metadata.map(({id,standard,artist,length,n},i)=>{
   assert.ok(/^[A-Za-z0-9_-]+$/.test(id)&&length>0&&n>=1)
   const raw=file(join(root,'beats',id+'.txt'))
   return {id:i+1,group:standard,artist,seconds:length,period:n,clock:sha(raw),...predict(bars(raw),n,length)}
 })
 console.log(rows.length,new Set(rows.map(r=>r.group)).size,rows.filter(r=>!r.observed).length)
 seal(dest,{script:sha(file(new URL(import.meta.url))),solver:sha(file('src/music/blocks.ts')),metadata:sha(md),rows})
}
