/** T6 on the development waveforms: candidates, posteriors and events.
 * Every T7 arm reuses this clock. usage: dev-reference.mjs FEAT PROBES OUT shard shards [songs]   songs: only the whole-song panels */
import {readFileSync as file,writeFileSync as save,readdirSync as ls,openSync,readSync,closeSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {load} from '../triple/correction.ts'
import {fields} from '../quiet/fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {patches} from '../ghost/patch.ts'
import {lowPitch} from '../triple/low-pitch.ts'
const [feat,probes,out,shard,shards,only]=process.argv.slice(2)
export const t6=load(JSON.parse(file(new URL('../triple/candidate.json',import.meta.url),'utf8')))
/** One front-end pass gives the frames, posteriors and strengths. */
export function trace(l,r=l){
 const {pcm,air}=collectInput(l,r),list=fields(pcm,12000,air),p=[]
 const events=t6.infer(list,pcm.length/12000,()=>patches(l,r),q=>p.push(q[0],q[1],q[2]),lowPitch(pcm))
 return {frames:list.map(c=>c.frame),p,events:events.map(e=>[['impact','strike','tick'].indexOf(e.kind),+e.peak.toFixed(6)])}
}
if(import.meta.main){
 const jobs=[]
 for(const f of ls(feat).filter(f=>/^(mix|perc|slakh|star)-dev-.*\.json$/.test(f)).sort()){
  let at=0
  for(const m of JSON.parse(file(join(feat,f),'utf8'))){jobs.push({key:f.slice(0,-5),wav:join(feat,f.replace('.json','.i16')),at,n:m.samples,ch:1,g:32767,m});at+=m.samples}
 }
 if(only)jobs.splice(0,jobs.length,...jobs.filter(j=>!j.key.startsWith('mix')))
 else for(const t of ['N13','N14']){const m=JSON.parse(file(join(feat,`neuro-dev-${t}.json`),'utf8'))[0];jobs.push({key:'neuro-dev-'+t,wav:join(feat,`neuro-dev-${t}.i16`),at:0,n:m.samples,ch:2,g:32768,m})}
 if(!only)for(let s=0;s<3;s++){const f=join(feat,`probe-dev-${s}.json`);for(const m of JSON.parse(file(f,'utf8')))jobs.push({key:'probe-dev-'+s,wav:join(probes,`probes-dev-${s}.i16`),at:m.wave,n:m.samples,ch:1,g:32000/1.5,m})}
 const rows=[]
 for(const [i,j] of jobs.entries()){
  if(i%shards!=shard)continue
  const b=Buffer.alloc(j.n*2*j.ch),fd=openSync(j.wav,'r');readSync(fd,b,0,b.length,j.at*2*j.ch);closeSync(fd)
  const v=new Int16Array(b.buffer,b.byteOffset,j.n*j.ch),l=new Float32Array(j.n),r=j.ch>1?new Float32Array(j.n):l
  for(let k=0;k<j.n;k++){l[k]=v[k*j.ch]/j.g;if(j.ch>1)r[k]=v[k*j.ch+1]/j.g}
  const t=trace(l,r);rows.push({key:j.key,at:j.m.at,...t,p:t.p.map(x=>+x.toFixed(6))})
 }
 save(join(out,`t6-dev-${only?'songs-':''}${shard}.json`),JSON.stringify(rows))
}
