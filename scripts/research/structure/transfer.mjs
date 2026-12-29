/** Test the trained descriptor component downstream of the very same
 * production chroma frontend. No proposal here is used for playability.
 * Only benchmark.mjs certifies a complete, browser-generated course. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { mono12k } from '../../../src/music/input.ts'
import { features } from '../../../src/music/features.ts'
import { SPECTRA_PER_SECOND } from '../../../src/spectrum.ts'
import { recurrence,harmonicBorders } from '../../../src/music/recurrence.ts'
import { pair,combine,summary } from '../../score.mjs'
import { digest } from '../../benchmark-bundle.mjs'
import { boundaries } from './model.ts'
const [root,dir,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p)),sha=digest(file(join(dir,'detector.json')))
assert.equal(sha,file(join(dir,'freeze.txt'),'utf8').trim())
const model=read(join(dir,'detector.json'))
const sets=['reference','holdout','archival'],key='livery_stable_blues'
const inputs=['crossing','current','foundry','haze','ion','lantern','azul','canopy','clay','ember','parallax',key]
const runs={}
for(const id of inputs){
  const raw=file(join(root,id===key?'pd/pcm':'pcm',id+'.f32'))
  const stereo=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
  const l=new Float32Array(stereo.length/2),r=l.slice()
  for(let i=0;i<l.length;i++){l[i]=stereo[i*2];r[i]=stereo[i*2+1]}
  const f=features(mono12k(l,r),12000)
  const h=recurrence(f.chroma,SPECTRA_PER_SECOND)
  const {borders}=boundaries(model,f.chroma,SPECTRA_PER_SECOND)
  runs[id]={key:id,pcm:digest(raw),local:harmonicBorders(h,true),combined:harmonicBorders(h),temporal:borders}
}
const truth=read('tests/first-holdout.json').labelled.map(x=>({key:x.key,group:x.group,times:x.ref.sections.slice(1).map(s=>s.time)}))
const {calibration:c,centreSeconds}=read('reports/archival.json')
const jazz=read(join(root,'jaah','annotations',key+'.json'))
truth.push({key,group:'archival',times:jazz.parts.slice(1).map(x=>c.offset+(x.beats[0]-centreSeconds)*c.rate)})
const metrics={}
for(const group of sets){
  const subset=truth.filter(x=>x.group===group)
  const stats={}
  for(const name of ['local','combined','temporal']){
    stats[name]=[.5,3].map(d=>summary(combine(subset.map(row=>pair(row.times,runs[row.key][name],d)))))
    console.log(group,name,stats[name][0].f1,stats[name][1].f1,stats[name][0].detected)
  }
  metrics[group]=stats
}
if(dest)save(dest,JSON.stringify({sha,metrics,runs},null,2)+'\n')
