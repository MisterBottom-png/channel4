import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {collectInput} from '../../../src/music/tiles.ts'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {voices} from '../../../src/music/voices.ts'
import {harmony} from '../../../src/music/harmony.ts'
import {chordControl,scenes} from './harmony-probes.mjs'
const [split,root,dest]=process.argv.slice(2)
const code=Object.fromEntries(['features','input','tiles','voices','peaks','harmony'].map(n=>[n,sha(file('src/music/'+n+'.ts'))]))
const rows=[]
function estimate(pcm,label) {
 const bank=peakBank(Math.ceil(pcm.length/480),12000)
 const f=features(pcm,12000,bank),p=bank.finish(),v=voices(p,'motion')
 const take=q=>({chord:Array.from(q.chord.code),key:Array.from(q.key.code),tuning:q.tuningCents,strength:q.tuningEvidence})
 const revised=harmony(p,v)
 const old=harmony(p,{...v,chroma:f.chroma,bass:{...v.bass,presence:new Float32Array(v.bass.presence.length)}})
 rows.push({...label,seconds:f.duration,sha:sha(pcm),old:take(old),revised:take(revised)})
 console.log(label.id,f.duration,revised.tuningCents)
}
if(split==='archive'){
 for(const [i,path,id] of [[1,'pd','livery_stable_blues'],[2,'stlouis','st_louis_blues']]){
   const b=file(join(root,path,'pcm',id+'.f32'))
   const stereo=new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
   const l=new Float32Array(stereo.length/2),r=l.slice()
   for(let j=0;j<l.length;j++){l[j]=stereo[2*j];r[j]=stereo[2*j+1]}
   estimate(collectInput(l,r).pcm,{id:i,pcm:sha(b)})
 }
}else{
 const base=split==='reserve'?2003:113
 for(let i=0;i<scenes.length;i++){
   for(let k=0;k<6;k++){
     const seed=base+i*6+k,kind=scenes[i]
     const {x}=chordControl(seed,kind)
     estimate(x,{seed,id:kind})
   }
 }
}
seal(dest,{code:{...code,predict:sha(file('scripts/research/listening/harm-predict.mjs'))},split,rows})
