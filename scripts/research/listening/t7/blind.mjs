/** The one blind run. Refuses to start until frozen.json is committed and
 * every model file matches it. Saves event times only, score.mjs reads them.
 * usage: blind.mjs CONFIG OUT shard shards
 * CONFIG json: {mdb,neuro,egmd,python}. A missing source is an error.
 * With {rehearse:{primary,models,code}} the same program runs on development
 * panels only: validation scenes, N13-N14, and a stand-in song folder. */
import {readFileSync as file,writeFileSync as save,readdirSync as ls,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {join,dirname,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath as local} from 'node:url'
import {checksum} from '../../../../src/music/integrity.ts'
import {signature,sample} from '../percussion/generated.mjs'
import {collectInput} from '../../../../src/music/tiles.ts'
import {classify} from '../../../../src/music/transients.ts'
import {fields} from '../quiet/fields.ts'
import {patches} from '../ghost/patch.ts'
import {lowPitch} from '../triple/low-pitch.ts'
import {load as loadT6} from '../triple/correction.ts'
import {load as loadT7} from './detector.ts'
import {stereo48,wav,resample} from './wav.mjs'
const here=dirname(local(import.meta.url)),[config,out,shard,shards]=process.argv.slice(2),cfg=JSON.parse(file(config,'utf8'))
const git=(...a)=>run('git',['-C',here,...a],{encoding:'utf8',maxBuffer:1e8})
const dry=!!cfg.rehearse,text=dry?JSON.stringify(cfg.rehearse):file(join(here,'frozen.json'),'utf8'),frozen=JSON.parse(text)
if(!dry&&git('show','HEAD:./frozen.json')!==text)throw Error('Freeze is not committed')
if(dry&&/mdbdrums/i.test(cfg.mdb))throw Error('No rehearsal on a blind set')
for(const [f,h] of Object.entries(frozen.code))if(checksum(new Uint8Array(file(join(here,f))))!==h)throw Error('Changed source '+f)
const T6=JSON.parse(file(join(here,'../triple/candidate.json'),'utf8')),t6=loadT6(T6),names=['impact','strike','tick'],loose=[t6.cuts[0],.26,.05]
const arms=Object.entries(frozen.models).map(([name,m])=>{
 const b=new Uint8Array(file(resolve(here,m.file)))
 if(b.length!==m.bytes||checksum(b)!==m.sha256)throw Error('Changed model '+name)
 return [name,name===frozen.primary?loadT7(b):loadT7(b,12000)]
})
const times=ev=>names.map(n=>ev.filter(e=>e.kind===n).map(e=>+e.peak.toFixed(6)))
function detect(l,r){
 const {pcm,air}=collectInput(l,r),list=fields(pcm,12000,air),p=[],est={}
 est.t6=times(t6.infer(list,pcm.length/12000,()=>patches(l,r),q=>p.push(q.slice()),lowPitch(pcm)))
 let at=0;est.loose=times(classify(list,pcm.length/12000,()=>p[at++],loose))
 for(const [name,m] of arms)est[name]=times(m.detect(l,r))
 return est
}
const split=t=>[0,1,2].map(k=>t.filter(e=>e[1]===k).map(e=>e[0]).sort((a,b)=>a-b))
const jobs=[]
for(const f of ls(cfg.mdb+'/audio/full_mix').filter(f=>f.endsWith('.wav')).sort())jobs.push({set:'mdb',weight:9,clip:f.replace('_MIX.wav',''),open(){
 const [l,r]=stereo48(cfg.mdb+'/audio/full_mix/'+f),read=d=>file(`${cfg.mdb}/annotations/${d}/`+f.replace('_MIX.wav',`_${d}.txt`),'utf8').trim().split('\n').map(x=>x.trim().split(/\s+/)).map(([t,c])=>[+t,c])
 const map={KD:0,SD:1,HH:2,CY:2},sub=read('subclass')
 return {l,r,truth:split(read('class').filter(e=>e[1] in map).map(e=>[e[0],map[e[1]]])),ghost:sub.filter(e=>e[1]==='SDG').map(e=>e[0]),group:this.clip}
}})
for(const set of ['first','broad','noise'].map(n=>n+(dry?'-validation':'-reserve')))for(const seed of signature(set).group)jobs.push({set,weight:.15,clip:String(seed),open(){const {x,truth}=sample(set,seed);return {l:x,r:x,truth:split(truth.map(e=>[e[1],e[0]])),ghost:[],group:set+seed}}})
for(const t of dry?['N13','N14']:['N15','N16'])jobs.push({set:'neuro',weight:5,clip:t,open(){
 const d=mkdtempSync(join(tmpdir(),'t7-'));let w
 try{run(cfg.python,['-I','-c','import sys,soundfile as s;x,r=s.read(sys.argv[1],dtype="int16");s.write(sys.argv[2],x,r,subtype="PCM_16")',`${cfg.neuro}/songs/${t}.flac`,d+'/x.wav']);w=wav(d+'/x.wav')}finally{rmSync(d,{recursive:true})}
 const a=JSON.parse(file(`${cfg.neuro}/annotations/${t}/labels.json`,'utf8')).actors
 return {l:w.channels[0],r:w.channels[1],truth:split(a.map(e=>[e.time,e.kind])),ghost:a.filter(e=>e.kind===1&&e.weak).map(e=>e.time).sort((x,y)=>x-y),group:t}
}})
for(const f of ls(cfg.egmd).filter(f=>(dry?/^mix-dev-.*\.json$/:/^mix-blind-.*\.json$/).test(f)).sort()){
 let at=0
 for(const m of JSON.parse(file(join(cfg.egmd,f),'utf8'))){const from=at;at+=m.samples;jobs.push({set:m.set==='mix'?'egmd':'egmd-empty',weight:1.5,clip:m.id??`empty-${f}-${from}`,open(){
  const b=file(join(cfg.egmd,f.replace('.json','.i16'))),x=Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset+from*2,b.byteOffset+(from+m.samples)*2)),v=>v/32767)
  // Contacts under velocity 12 are ignored for every arm alike.
  return {l:x,r:x,truth:split(m.truth.filter(e=>e[2]>=12).map(e=>[e[0],e[1]])),soft:split(m.truth.filter(e=>e[2]<12).map(e=>[e[0],e[1]])),ghost:m.truth.filter(e=>e[1]===1&&e[2]>=12&&e[2]<45).map(e=>e[0]),group:m.kit+'|'+(m.id??'empty').split('/')[0],kit:m.kit}
 }})}
}
// Balanced static assignment, longest first.
const load=Array(+shards).fill(0),mine=[]
for(const j of jobs.map((j,i)=>({...j,i})).sort((a,b)=>b.weight-a.weight||a.i-b.i)){const s=load.indexOf(Math.min(...load));load[s]+=j.weight;if(s===+shard)mine.push(j)}
const rows=[]
for(const j of mine){
 const {l,r,...d}=j.open()
 rows.push({set:j.set,clip:j.clip,seconds:l.length/48000,...d,est:detect(l,r)})
}
save(join(out,`blind-${shard}.json`),JSON.stringify({frozen:checksum(new TextEncoder().encode(text)),rows}))
