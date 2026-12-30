/** Measure the deployed head on acoustic piano as a negative control for
 * instrument recognition. Genuine piano impacts are not drum labels. */
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {deserialize} from 'node:v8'
import {join} from 'node:path'
import {sha,seal} from './inputs.mjs'
import {transientHead} from '../../../src/music/hit-model.ts'
import {localHits,transientModel,unpackHead} from '../../../src/music/hits.ts'
import {classify,transientInputs} from '../../../src/music/transients.ts'
import {collectInput} from '../../../src/music/tiles.ts'
import {kinds} from './bursts.mjs'
const [root,observations,dest,ablation,cuts]=process.argv.slice(2)
const code=Object.fromEntries(['src/music/tiles.ts','src/music/transients.ts','src/music/hits.ts','src/music/hit-model.ts','engine/hits.json','scripts/research/listening/hit-audit.mjs'].map(k=>[k,sha(file(k))]))
if(!transientModel())throw Error('Transient model failed to initialize')
let predict=localHits
if(ablation){
 const model=JSON.parse(file(ablation))
 code.ablation=sha(file(ablation))
 if(cuts){
  const validation=JSON.parse(file(cuts))
  if(validation.code.weights!==code.ablation)throw Error('Different training run')
  const heads=[0,1,2].map(n=>transientHead(new Float16Array(model.models['independent'+n].weights),6,1))
  const fn=x=>heads.map(h=>h(x)[0])
  code.selection=sha(file(cuts))
  predict=(x,s)=>classify(x,s,fn,validation.selection.independent)
 }else{
  const head=transientHead(unpackHead(model),model.width)
  predict=(x,s)=>classify(x,s,head,model.thresholds)
 }
}
const rows=[]
for(const entry of ls(join(root,'pcm')).filter(k=>k.endsWith('.f32')).sort()){
 const id=entry.split('.')[0]
 const b=file(join(root,'pcm',entry))
 const stereo=new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
 const l=new Float32Array(stereo.length/2),r=l.slice()
 for(let j=0;j<l.length;j++){l[j]=stereo[2*j];r[j]=stereo[2*j+1]}
 const obs=deserialize(file(join(observations,id+'.obs')))
 if(sha(b)!==obs.pcm)throw Error('Source changed')
 const {pcm,air}=collectInput(l,r)
 const start=performance.now()
 const x=transientInputs(pcm,12000,air)
 const seconds=pcm.length/12000
 const time=performance.now()
 const detected=predict(x,seconds)
 const done=performance.now()
 const acoustic=classify(x,seconds)
 const counts=a=>Object.fromEntries(kinds.map(kind=>[kind,a.filter(h=>h.kind===kind).length]))
 const stats=counts(detected)
 rows.push({id,digest:obs.pcm,seconds,ms:[time-start,done-time],candidates:x.length,analytic:counts(acoustic),model:stats,
  strong:counts(detected.filter(h=>h.evidence>.96)),audible:counts(detected.filter(h=>h.strength>.6)),
  noisy:counts(detected.filter(h=>obs.peaks.attack[Math.round(h.peak*25)]>.25)),
  weakTone:counts(detected.filter(h=>obs.peaks.tone[Math.round(h.peak*25)]<.55))})
 console.log(id,stats)
}
seal(dest,{code,rows})
