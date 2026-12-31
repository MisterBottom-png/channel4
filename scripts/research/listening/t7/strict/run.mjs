/** The strict test. New material first, then a second look at the sets the
 * first T7 was already scored on. Saves event times, score.mjs reads them.
 * With {dry,frozen} in CONFIG it rehearses on development stand-ins.
 * usage: run.mjs CONFIG OUT shard shards | run.mjs CONFIG labels */
import {readFileSync as file,writeFileSync as save,readdirSync as ls,mkdtempSync,rmSync,mkdirSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {join,dirname,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath as local,pathToFileURL} from 'node:url'
import {checksum} from '../../../../../src/music/integrity.ts'
import {signature,sample} from '../../percussion/generated.mjs'
import {collectInput} from '../../../../../src/music/tiles.ts'
import {fields} from '../../quiet/fields.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {load as loadT6} from '../../triple/correction.ts'
import {load as loadT7} from '../detector.ts'
import {load as loadStrict} from './detector.ts'
import {stereo48,wav} from '../wav.mjs'
const here=dirname(local(import.meta.url)),listening=join(here,'../..'),[config,out,shard,shards]=process.argv.slice(2),cfg=JSON.parse(file(config,'utf8')),only=out==='labels'
const names=['impact','strike','tick'],times=ev=>names.map(n=>ev.filter(e=>e.kind===n).map(e=>+e.peak.toFixed(6))),split=t=>[0,1,2].map(k=>t.filter(e=>e[1]===k).map(e=>e[0]).sort((a,b)=>a-b)),none=[[],[],[]]
let text='',arms=[]
if(!only){
 text=file(cfg.dry?cfg.frozen:join(here,'frozen.json'),'utf8');const frozen=JSON.parse(text)
 if(!cfg.dry&&run('git',['-C',here,'show','HEAD:./frozen.json'],{encoding:'utf8'})!==text)throw Error('Freeze is not committed')
 for(const [f,h] of Object.entries(frozen.code))if(checksum(new Uint8Array(file(join(here,f))))!==h)throw Error('Changed source '+f)
 arms=Object.entries(frozen.models).map(([n,m])=>{const b=new Uint8Array(file(resolve(here,m.file)));if(checksum(b)!==m.sha256)throw Error('Changed model '+n);return [n,(m.strict?loadStrict:loadT7)(b)]})
}
const t6=only?null:loadT6(JSON.parse(file(join(here,'../../triple/candidate.json'),'utf8')))
const detect=(l,r)=>{const {pcm,air}=collectInput(l,r);return {t6:times(t6.infer(fields(pcm,12000,air),pcm.length/12000,()=>patches(l,r),undefined,lowPitch(pcm))),...Object.fromEntries(arms.map(([n,m])=>[n,times(m.detect(l,r))]))}}
const jobs=[]
// New: IDMT loops.
for(const f of ls(cfg.idmt+'/annotation_xml').filter(f=>f.endsWith('.xml')).sort())jobs.push({set:'idmt',weight:1,clip:f.replace('#MIX.xml',''),open(){
 const [l,r]=stereo48(join(cfg.idmt,'audio',f.replace('.xml','.wav'))),e=[...file(join(cfg.idmt,'annotation_xml',f),'utf8').matchAll(/<onsetSec>([\d.]+)<\/onsetSec>[\s\S]*?<instrument>(\w+)<\/instrument>/g)].map(m=>[+m[1],{KD:0,SD:1,HH:2}[m[2]]])
 return {l,r,truth:split(e),soft:none}}})
// New: Slakh songs.
const refs=JSON.parse(file(cfg.slakh+'/refs.json','utf8'))
for(const [n,v] of Object.entries(refs))jobs.push({set:'slakh',weight:v.seconds/15,clip:n,open(){const [l,r]=stereo48(`${cfg.slakh}/${n}.wav`);return {l,r,truth:v.truth,soft:v.soft}}})
// New: control clips from the held-out ranges, fresh seeds. Only the seed-list check is dropped.
const tmp=mkdtempSync(join(tmpdir(),'t7s-'));process.on('exit',()=>rmSync(tmp,{recursive:true,force:true}))
async function open(name,check){let s=file(join(listening,name),'utf8');if(!s.includes(check))throw Error('Generator changed '+name);s=s.replace(check,'').replace(/from '\.\/(controls|bursts|responses)\.mjs'/g,(_,n)=>`from '${pathToFileURL(join(listening,n+'.mjs')).href}'`);save(join(tmp,name),s);return import(pathToFileURL(join(tmp,name)).href)}
const bursts=await import(pathToFileURL(join(listening,'bursts.mjs')).href),broad=await open('responses.mjs',"if(!subset(split).includes(seed))throw Error('Incorrect fold')"),noise=await open('nuisance.mjs',"if(!seeds(split).includes(seed))throw Error('Incorrect split')")
const fold=cfg.dry?'validation':'reserve',few=cfg.dry?8:1,start=cfg.dry?700000:5000000
for(const [n,from,count,make] of [['first',start,64/few,s=>bursts.generate(s,fold)],['broad',start+1e5,64/few,s=>broad.generate(s,fold)],['noise',start+2e5,128/few,s=>noise.make(s,fold)]])for(let i=0;i<count;i++)jobs.push({set:'control-new',weight:.3,clip:n+(from+i),open(){const q=make(from+i);return {l:q.x,r:q.x,truth:split(q.events.map(e=>[e.t,names.indexOf(e.kind)])),soft:none}}})
if(!cfg.dry){
 // Second look.
 for(const f of ls(cfg.mdb+'/audio/full_mix').filter(f=>f.endsWith('.wav')).sort())jobs.push({set:'mdb',weight:4,clip:f.replace('_MIX.wav',''),open(){
  const [l,r]=stereo48(cfg.mdb+'/audio/full_mix/'+f),map={KD:0,SD:1,HH:2,CY:2};return {l,r,soft:none,truth:split(file(`${cfg.mdb}/annotations/class/`+f.replace('_MIX.wav','_class.txt'),'utf8').trim().split('\n').map(x=>x.trim().split(/\s+/)).filter(e=>e[1] in map).map(([t,c])=>[+t,map[c]]))}}})
 for(const set of ['first-reserve','broad-reserve','noise-reserve'])for(const seed of signature(set).group)jobs.push({set:'control-old',weight:.3,clip:set+seed,open(){const {x,truth}=sample(set,seed);return {l:x,r:x,truth:split(truth.map(e=>[e[1],e[0]])),soft:none}}})
 for(const t of ['N15','N16'])jobs.push({set:'neuro',weight:7,clip:t,open(){run(cfg.python,['-I','-c','import sys,soundfile as s;x,r=s.read(sys.argv[1],dtype="int16");s.write(sys.argv[2],x,r,subtype="PCM_16")',`${cfg.neuro}/songs/${t}.flac`,`${tmp}/${t}.wav`]);const w=wav(`${tmp}/${t}.wav`);return {l:w.channels[0],r:w.channels[1],soft:none,truth:split(JSON.parse(file(`${cfg.neuro}/annotations/${t}/labels.json`,'utf8')).actors.map(e=>[e.time,e.kind]))}}})
 for(const f of ls(cfg.egmd).filter(f=>/^mix-blind-.*\.json$/.test(f)).sort()){let at=0
  for(const m of JSON.parse(file(join(cfg.egmd,f),'utf8'))){const from=at;at+=m.samples;jobs.push({set:m.set==='mix'?'egmd':'egmd-empty',weight:2,clip:m.id??`empty-${f}-${from}`,open(){const b=file(join(cfg.egmd,f.replace('.json','.i16'))),x=Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset+from*2,b.byteOffset+(from+m.samples)*2)),v=>v/32767),part=q=>split(m.truth.filter(q).map(e=>[e[0],e[1]]));return {l:x,r:x,truth:part(e=>e[2]>=12),soft:part(e=>e[2]<12)}}})}}
}
if(only){const c={};for(const j of jobs){const d=j.open(),o=c[j.set]??={clips:0,seconds:0,truth:[0,0,0],withoutDrums:0,last:0};o.clips++;o.seconds+=d.l.length/48000;d.truth.forEach((t,k)=>{o.truth[k]+=t.length;o.last=Math.max(o.last,(t.at(-1)??0)-d.l.length/48000)});o.withoutDrums+=d.truth.every(t=>!t.length)};console.log(c);process.exit()}
const load=Array(+shards).fill(0),mine=[]
for(const j of jobs.map((j,i)=>({...j,i})).sort((a,b)=>b.weight-a.weight||a.i-b.i)){const s=load.indexOf(Math.min(...load));load[s]+=j.weight;if(s===+shard)mine.push(j)}
const rows=[];for(const j of mine){const {l,r,...d}=j.open();rows.push({set:j.set,clip:j.clip,seconds:l.length/48000,...d,est:detect(l,r)})}
mkdirSync(out,{recursive:true});save(join(out,`strict-${shard}.json`),JSON.stringify({frozen:checksum(new TextEncoder().encode(text)),rows}))
