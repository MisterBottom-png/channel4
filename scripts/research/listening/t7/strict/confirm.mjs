/** The one confirmation run of CONFIRM.md. Files come from frozen.json.
 * usage: confirm.mjs SLAKH_FOLDER OUT shard shards */
import {readFileSync as file,writeFileSync as save,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath as local,pathToFileURL} from 'node:url'
import {checksum} from '../../../../../src/music/integrity.ts'
import {collectInput} from '../../../../../src/music/tiles.ts'
import {fields} from '../../quiet/fields.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {load as loadT6} from '../../triple/correction.ts'
import {load} from './detector.ts'
import {stereo48} from '../wav.mjs'
const here=dirname(local(import.meta.url)),listening=join(here,'../..'),[songs,out,shard,shards]=process.argv.slice(2),text=file(join(here,'frozen.json'),'utf8'),frozen=JSON.parse(text)
for(const [f,h] of Object.entries(frozen.code))if(checksum(new Uint8Array(file(join(here,f))))!==h)throw Error('Changed source '+f)
const arms=['strict','retrained'].map(n=>{const m=frozen.models[n],b=new Uint8Array(file(resolve(here,m.file)));if(checksum(b)!==m.sha256)throw Error('Changed model '+n);return [n,load(b)]}),t6=loadT6(JSON.parse(file(join(here,'../../triple/candidate.json'),'utf8')))
const names=['impact','strike','tick'],times=ev=>names.map(n=>ev.filter(e=>e.kind===n).map(e=>+e.peak.toFixed(6))),split=t=>[0,1,2].map(k=>t.filter(e=>e[1]===k).map(e=>e[0]).sort((a,b)=>a-b))
const detect=(l,r)=>{const {pcm,air}=collectInput(l,r);return {t6:times(t6.infer(fields(pcm,12000,air),pcm.length/12000,()=>patches(l,r),undefined,lowPitch(pcm))),...Object.fromEntries(arms.map(([n,m])=>[n,times(m.detect(l,r))]))}}
const tmp=mkdtempSync(join(tmpdir(),'t7c-'));process.on('exit',()=>rmSync(tmp,{recursive:true,force:true}))
async function open(name,check){let s=file(join(listening,name),'utf8');if(!s.includes(check))throw Error('Generator changed '+name);s=s.replace(check,'').replace(/from '\.\/(controls|bursts|responses)\.mjs'/g,(_,n)=>`from '${pathToFileURL(join(listening,n+'.mjs')).href}'`);save(join(tmp,name),s);return import(pathToFileURL(join(tmp,name)).href)}
const bursts=await import(pathToFileURL(join(listening,'bursts.mjs')).href),broad=await open('responses.mjs',"if(!subset(split).includes(seed))throw Error('Incorrect fold')"),noise=await open('nuisance.mjs',"if(!seeds(split).includes(seed))throw Error('Incorrect split')"),jobs=[]
for(const [n,v] of Object.entries(JSON.parse(file(songs+'/refs.json','utf8'))))jobs.push({set:'slakh',weight:v.seconds/15,clip:n,open(){const [l,r]=stereo48(`${songs}/${n}.wav`);return {l,r,truth:v.truth,soft:v.soft}}})
for(const [n,from,count,make] of [['first',6000000,64,s=>bursts.generate(s,'reserve')],['broad',6100000,64,s=>broad.generate(s,'reserve')],['noise',6200000,128,s=>noise.make(s,'reserve')]])for(let i=0;i<count;i++)jobs.push({set:'control-new',weight:.3,clip:n+(from+i),open(){const q=make(from+i);return {l:q.x,r:q.x,truth:split(q.events.map(e=>[e.t,names.indexOf(e.kind)])),soft:[[],[],[]]}}})
const sum=Array(+shards).fill(0),rows=[]
for(const j of jobs.map((j,i)=>({...j,i})).sort((a,b)=>b.weight-a.weight||a.i-b.i)){const s=sum.indexOf(Math.min(...sum));sum[s]+=j.weight;if(s!==+shard)continue;const {l,r,...d}=j.open();rows.push({set:j.set,clip:j.clip,seconds:l.length/48000,...d,est:detect(l,r)})}
mkdirSync(out,{recursive:true});save(join(out,`strict-${shard}.json`),JSON.stringify({frozen:checksum(new TextEncoder().encode(text)),rows}))
