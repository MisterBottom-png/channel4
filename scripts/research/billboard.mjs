/** Test the *frozen* harmony component on human structural metadata.
 * Both estimators receive identical numeric chroma. The supplied timestamps,
 * including zero, are used verbatim. No per-track lag fitting or tuning. */
import { readFileSync as file,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { pair,summary } from '../score.mjs'
import { randomStream } from '../../src/math.ts'
import { recurrence,harmonicBorders } from '../../src/music/recurrence.ts'
import { quantile,sum } from '../statistics.mjs'
const [root,dest]=process.argv.slice(2)
const hash=v=>createHash('sha256').update(v).digest('hex')
const code=hash(file('src/music/recurrence.ts'))
assert.equal(code,JSON.parse(file('reports/chroma.json')).hash,'The harmony engine has changed since the JAAH evaluation')
const catalog=file(join(root,'index.json')),slots=JSON.parse(catalog)
const features=new Map()
for(const x of slots){
  if(features.has(x.hash))continue
  const buffer=file(join(root,x.hash+'.f32'))
  assert.equal(hash(buffer),x.hash)
  const data=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/4)
  assert.equal(data.length,x.frames*12)
  const r=recurrence(data,44100/2048)
  features.set(x.hash,{base:harmonicBorders(r,true),combined:harmonicBorders(r)})
}
const unique=new Set()
function compare(x,lag=0){
  const out={id:x.id,decade:x.decade}
  const methods=features.get(x.hash)
  for(const [name,borders] of Object.entries(methods)){
    out[name]=[.5,3].map(d=>{
      const s=summary(pair(x.starts,borders.map(t=>t+lag),d))
      return {tp:s.tp,reference:s.reference,detected:s.detected,f1:s.f1}
    })
  }
  return out
}
const scores=slots.map(x=>{
  const first=!unique.has(x.hash)
  unique.add(x.hash)
  return {...compare(x),first}
})
const separate=scores.filter(x=>x.first)
function aggregate(xs){
  const out={n:xs.length}
  for(const method of ['base','combined']){
    out[method]=[0,1].map(j=>{
      const rows=xs.map(x=>x[method][j]),total=k=>sum(rows,x=>x[k])
      const n=total('reference'),m=total('detected'),hits=total('tp')
      return {reference:n,detected:m,matched:hits,precision:hits/m,recall:hits/n,f1:2*hits/(n+m),macro:total('f1')/rows.length}
    })
  }
  return out
}
const offsets=[-8192/44100,8192/44100]
const sensitivity=offsets.map(offset=>({offset,...aggregate(slots.map(x=>compare(x,offset)))}))
const decades=Array.from(new Set(scores.map(x=>x.decade))).sort()
const eras=Object.fromEntries(decades.map(d=>[d,aggregate(separate.filter(x=>x.decade===d))]))
// Nonparametric, paired resampling by distinct input. Do not treat repeated
// chart entries or multiple section boundaries in one song as independent.
const seed=51793
const random=randomStream(seed)
const gains=[[],[]]
for(let i=0;i<2000;i++){
  const sample=separate.map(()=>separate[Math.floor(random()*separate.length)])
  const r=aggregate(sample)
  for(let j=0;j<2;j++)gains[j].push(r.combined[j].f1-r.base[j].f1)
}
const interval=gains.map(x=>[quantile(x,.025),quantile(x,.975)])
const results={source:'McGill Billboard 2.0 CC0, SALAMI-style form block onsets and Chordino numeric chroma',
  hash:code,manifest:hash(catalog),main:aggregate(scores),distinct:aggregate(separate),
  bootstrap:{seed,samples:gains[0].length,statistic:'combined minus base micro F1 on distinct chromagrams',interval},
  eras,sensitivity,tolerance:[.5,3],scores}
console.log(results.main,results.distinct,results.bootstrap)
if(dest)writeFileSync(dest,JSON.stringify(results)+'\n')
