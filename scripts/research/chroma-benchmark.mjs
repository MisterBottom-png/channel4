/** Numeric chroma inputs supplied by Jazz Audio-Aligned Harmony. This
 * benchmark has neither audio nor percussion/energy estimates. Compare
 * two harmonic proposals to hand-marked top-level form boundaries. */
import { readFileSync as file,readdirSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { recurrence,harmonicBorders } from '../../src/music/recurrence.ts'
import { pair,summary } from '../score.mjs'
const root=process.argv[2]||'research/jaah'
// Timestamp spectra at the centre of Vamp's unpadded 16384-sample
// window. See the label-free impulse test in frame-centre.py.
const centre=8192/44100
const find=part=>part.beats?.[0]??find(part.parts[0])
const keys=readdirSync(join(root,'features')).filter(k=>k.endsWith('.csv.gz')).sort()
const scores=keys.map(f=>{
  const id=f.slice(0,-7)
  const rows=gunzipSync(file(join(root,'features',f))).toString().trim().split(/\r?\n/)
  const data=new Float32Array(rows.length*12)
  rows.forEach((s,i)=>{
    const fields=s.split(',').map(Number)
    if(fields.length!==13||fields.some(x=>!Number.isFinite(x))||
      Math.abs(fields[0]-i*2048/44100)>.01)throw Error('Timing issue in '+id)
    data.set(fields.slice(1),i*12)
  })
  const r=recurrence(data,44100/2048)
  const base=harmonicBorders(r,true),combined=harmonicBorders(r)
  const label=JSON.parse(file(join(root,'annotations',id+'.json')))
  const ref=label.parts.slice(1).map(find)
  const result={id}
  for(const [name,list] of Object.entries({base,combined})){
    result[name]=[.5,3].map(d=>summary(pair(ref,list.map(t=>t+centre),d)))
  }
  return result
})
const total={}
for(const name of ['base','combined']){
  total[name]=[0,1].map(i=>{
    const rows=scores.map(t=>t[name][i])
    const count=k=>rows.reduce((s,x)=>s+x[k],0)
    const a=count('reference'),b=count('detected'),n=count('tp')
    return {reference:a,detected:b,matched:n,precision:n/b,recall:n/a,f1:2*n/(a+b),
      macro:count('f1')/rows.length}
  })
}
const result={source:'Jazz Audio-Aligned Harmony (MTG), numeric features and top-level human boundaries',
  hash:createHash('sha256').update(file('src/music/recurrence.ts')).digest('hex'),
  count:scores.length,tolerance:[.5,3],centre,total,scores}
console.log(result.count,total)
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n')
