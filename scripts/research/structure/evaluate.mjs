/** Frozen model evaluation, reported independently of scoring or gameplay.
 * Use --dev for implementation parity prior to running on test artists. */
import { readFileSync as file,writeFileSync as save,readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { gunzipSync } from 'node:zlib'
import { recurrence,harmonicBorders } from '../../../src/music/recurrence.ts'
import { pair,summary } from '../../score.mjs'
import { quantile,sum } from '../../statistics.mjs'
import { randomStream } from '../../../src/math.ts'
import { boundaries } from './model.ts'

const [root,dir,dest]=process.argv.slice(2)
const dev=process.argv.includes('--dev')
const hash=v=>createHash('sha256').update(v).digest('hex')
const candidate=file(join(dir,'detector.json'))
const model=JSON.parse(candidate)
const validation=JSON.parse(file(join(dir,'validation.json')))
const frozen=hash(candidate)
const report={model:frozen,epoch:model.epoch,threshold:model.threshold,features:model.source}
assert.equal(hash(file('scripts/research/structure/inputs.ts')),report.features)
if(!dev)assert.equal(file(join(dir,'freeze.txt'),'utf8').trim(),frozen)
const collections={}
const rate=44100/2048,seed=42381,boots=2000
function score(id,group,x,ref,offset=0){
  const r=recurrence(x,rate)
  const {borders}=boundaries(model,x,rate)
  const sets={local:harmonicBorders(r,true),combined:harmonicBorders(r),temporal:borders}
  const out={id,group}
  for(const [k,t] of Object.entries(sets)){
    out[k]=[.5,3].map(d=>{
      const s=summary(pair(ref,t.map(v=>v+offset),d))
      return {tp:s.tp,reference:s.reference,detected:s.detected,f1:s.f1}
    })
  }
  return out
}
function analyze(rows){
  const total={}
  for(const key of ['local','combined','temporal']){
    total[key]=[0,1].map(j=>{
      const samples=rows.map(r=>r[key][j])
      const get=k=>sum(samples,s=>s[k])
      const tp=get('tp'),reference=get('reference'),detected=get('detected')
      return {tp,detected,reference,precision:tp/detected,recall:tp/reference,f1:2*tp/(detected+reference),
        macro:get('f1')/samples.length}
    })
  }
  return total
}
function add(key,rows){
  const map=new Map()
  for(const row of rows){
    if(!map.has(row.group))map.set(row.group,[])
    map.get(row.group).push(row)
  }
  const groups=Array.from(map.values()),random=randomStream(seed)
  const perSong=analyze(rows)
  const gain=[[],[]]
  for(let i=0;i<boots;i++){
    const draw=groups.flatMap(()=>groups[Math.floor(random()*groups.length)])
    const sample=analyze(draw)
    for(let k=0;k<2;k++)gain[k].push(sample.temporal[k].f1-sample.combined[k].f1)
  }
  const bootstrap=gain.map(list=>[quantile(list,.025),quantile(list,.975)])
  const pass=[0,1].every(j=>perSong.temporal[j].f1>perSong.combined[j].f1)&&perSong.temporal[0].detected<=perSong.combined[0].detected
  const result={count:rows.length,groups:groups.length,perSong,bootstrap,pass,rows}
  collections[key]=result
  console.log(key,rows.length,'eligible',pass,'interval',bootstrap)
  for(const [k,v] of Object.entries(perSong))console.log(k,v[0].f1,v[1].f1,v[0].detected)
  return result
}
const subset=dev?'dev':'test',data=file(join(root,'structure/eval',subset+'.json'))
assert.equal(hash(data),dev?'ff5e415eb6ad0f49684776cf801080cc834a6cd37497b519fcba14976298d645':'cd528493a9161eb7f3ff5b93adf23224125a8c2c06b810b6ea8d59e02906c1d0')
const rows=JSON.parse(data).map(row=>{
  const raw=file(join(root,'structure/compact',row.hash+'.f32'))
  assert.equal(hash(raw),row.hash)
  const x=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
  return score(row.id,row.group,x,row.starts)
})
const evaluated=add(subset,rows)
if(dev){
  const [a,b]=evaluated.perSong.temporal
  const v=validation[model.epoch-1]
  assert.equal(a.detected,v.predicted)
  assert.ok(Math.abs(a.f1-v.strict)<1e-8&&Math.abs(b.f1-v.broad)<1e-8)
  console.log('Validation scores reproduced in JS')
}else{
  const path=join(root,'jaah','features')
  const boundary=part=>part.beats?.[0]??boundary(part.parts[0])
  const jazz=readdirSync(path).filter(s=>s.endsWith('.csv.gz')).sort().map(f=>{
    const id=f.slice(0,-7)
    const matrix=gunzipSync(file(join(path,f))).toString().trim().split(/\r?\n/)
    const x=new Float32Array(matrix.length*12)
    matrix.forEach((v,i)=>x.set(v.split(',').slice(1).map(Number),i*12))
    const doc=JSON.parse(file(join(root,'jaah','annotations',id+'.json')))
    return score(id,hash((doc.artist||id).trim().toLowerCase()),x,doc.parts.slice(1).map(boundary),8192/44100)
  })
  add('jazz',jazz)
}
if(dest&&dest!=='-')save(dest,JSON.stringify({...report,seed,boots,collections})+'\n')
