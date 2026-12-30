/** Blinded, private acoustic observations for faster ablations. Derived
 * files remain next to the authorized research corpus, never in the app. */
import {readFileSync as file,writeFileSync as save,readdirSync as ls,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {serialize,deserialize} from 'node:v8'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {mono12k} from '../../../src/music/input.ts'
import {sha,seal} from './inputs.mjs'
const [root,dest]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const files=['src/music/features.ts','src/music/input.ts','src/music/peaks.ts','src/music/curves.ts','src/math.ts','scripts/research/listening/peak-cache.mjs']
const code=Object.fromEntries(files.map(s=>[s,sha(file(s))]))
const key=sha(JSON.stringify(code))
const rows=[]
for(const name of ls(join(root,'pcm')).sort().filter(s=>s.endsWith('.f32'))){
 const id=name.split('.')[0],start=performance.now()
 const src=file(join(root,'pcm',name))
 const pcm=sha(src)
 const path=join(dest,id+'.obs')
 if(!existsSync(path)){
  const a=new Float32Array(src.buffer,src.byteOffset,src.byteLength/4)
  const l=new Float32Array(a.length/2),r=l.slice()
  for(let i=0;i<l.length;i++){l[i]=a[2*i];r[i]=a[2*i+1]}
  const x=mono12k(l,r)
  const n=Math.ceil(x.length*25/12000),bank=peakBank(n,12000)
  const {contour,centroid,register,voicing,chroma}=features(x,12000,bank)
  const peaks=bank.finish()
  save(path,serialize({pcm,key,n,peaks,centroid,contour,register,voicing,chroma}),{flag:'wx'})
 }
 const bytes=file(path)
 const o=deserialize(bytes)
 if(o.key!==key||o.pcm!==pcm)throw Error('Use an empty cache for changed audio or front ends')
 rows.push({id,key,pcm,frames:o.n,hash:sha(bytes)})
 console.log(id,o.n,Math.round(performance.now()-start),o.peaks.tuning,o.peaks.tuningStrength)
}
seal(join(dest,'manifest.json'),{rows,key,code,rate:25})
