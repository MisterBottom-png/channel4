/** Blinded, centered observations. Keep the binary scratch files outside
 * the working tree. No labels enter a prediction pass. */
import {join} from 'node:path'
import {readFileSync as file,mkdirSync,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {serialize} from 'node:v8'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {voices} from '../../../src/music/voices.ts'
import {harmonicField} from '../../../src/music/field.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
import {run} from '../../../src/music/pass.ts'
import {sha,seal} from './inputs.mjs'
import {cases,scene} from './duets.mjs'
import {toneScenes,testTone} from './tone-controls.mjs'
const [name,split,dest,root]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const files=['features','peaks','voices','spatial','field','input','tiles','pass']
const code=Object.fromEntries([...files.map(k=>'src/music/'+k+'.ts'),
 ...['duets','tone-controls','ensemble-input',...(name==='ensemble'?['ensemble-scenes']:[])].map(k=>'scripts/research/listening/'+k+'.mjs')].map(k=>[k,sha(file(k))]))
const rows=[]
function prepare(data){
 const id=rows.length
 const {pcm,rate,air}=data
 const n=Math.ceil(pcm.length*25/rate),field=harmonicField(n,rate,air?.pan,true)
 const bank=peakBank(n,rate,2048,field.observe)
 const t=performance.now()
 const {centroid,register,contour,voicing}=features(pcm,rate,bank)
 const p=bank.finish(),before=performance.now()
 const {lead,rival,bass}=voices(p)
 const end=performance.now()
 const take=a=>a.filter((_,i)=>!(i%4))
 const {steady,tone,attack,residue,maximum,tuning}=p
 const saved=serialize({lead,rival,bass,field:field.data,steady,tone,attack,residue,maximum,tuning,
   ...(name==='piano'?{centroid:take(centroid),register:take(register),voicing:take(voicing),contour:take(contour)}:{})})
 const info={id,frames:n,pcm:sha(pcm),bytes:saved.length,hash:sha(saved),ms:before-t,solve:end-before}
 if(data.id)info.record=data.id
 if(data.raw)info.raw=data.raw
 rows.push(info)
 save(join(dest,id+'.obs'),saved,{mode:0o600,flag:'wx'})
 if(id%36===0||n>500)console.log(id,n,Math.round(before-t),Math.round(end-before))
}
if(name==='duo')for(const c of cases(split))prepare(scene(c))
else if(name==='tones'){
 const seeds=split==='reserve'?[2003,2019,2035,2051]:[113,129,145]
 for(const start of seeds)for(const [i,kind] of toneScenes.entries()){
   const {x:pcm,rate}=testTone(start+i,kind)
   prepare({pcm,rate})
 }
}else if(name==='ensemble'){
 const e=await import('./ensemble-scenes.mjs')
 for(const spec of e.ensembleCases(split)){
   const {left,right}=e.ensemble(spec)
   prepare({...run(positionedInput(left,right)),rate:12000})
 }
}else if(name==='piano'||name==='jazz'){
 for(const filename of ls(root).filter(s=>s.endsWith('.f32')).sort()){
   const bytes=file(join(root,filename)),x=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
   const left=new Float32Array(x.length/2),right=left.slice()
   for(let i=0;i<left.length;i++){left[i]=x[2*i];right[i]=x[2*i+1]}
   prepare({...run(positionedInput(left,right)),id:filename.slice(0,-4),rate:12000,raw:sha(bytes)})
 }
}else throw Error('Unsupported collection')
seal(join(dest,'index.json'),{name,split,rate:25,rows,code})
