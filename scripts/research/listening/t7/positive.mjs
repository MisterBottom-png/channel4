/** Positive control for the drumless check: drums added to a drumless recording must
 * be found there and nowhere else.
 * usage: positive.mjs EGMD_DEV_FOLDER AUDIO drumless.json */
import {readFileSync as file,readdirSync as ls,writeFileSync as save} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {load} from './detector.ts'
import {pair} from '../metrics.mjs'
const [dev,audio,p]=process.argv.slice(2),t7=load(new Uint8Array(file(new URL('t7.bin',import.meta.url)))),names=['impact','strike','tick'],rows=[]
const pcm=(p,...a)=>{const b=run('ffmpeg',['-nostdin','-v','error','-i',p,...a,'-ar','48000','-ac','1','-f','f32le','pipe:1'],{maxBuffer:2**30});return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
// Dry development drum performances (E-GMD validation), never the blind ones.
const drums=ls(dev).filter(f=>f.endsWith('.wav')).sort().map(f=>({f,x:pcm(dev+'/'+f)})).filter(d=>d.x.length>48000*20).slice(0,3)
for(const [group,id] of [['P','2303'],['Q','1931'],['PS','1773']])for(const d of drums){
 const x=pcm(`${audio}/${id}.wav`),y=x.slice(),at=48000*30,n=Math.min(d.x.length,48000*60,x.length-at),part=x.subarray(at,at+n),g=rms(part)/rms(d.x.subarray(0,n));for(let i=0;i<n;i++)y[at+i]=(y[at+i]+g*d.x[i])*.7
 const e=t7.detect(y,y),alone=t7.detect(d.x.slice(0,n),d.x.slice(0,n)),inside=q=>q.peak>=30&&q.peak<30+n/48000
 rows.push({group,id,drums:d.f.slice(0,34),drumSeconds:+(n/48000).toFixed(1),callsOnDrumsAlone:names.map(k=>alone.filter(q=>q.kind===k).length),callsWhereDrumsWereAdded:names.map(k=>e.filter(q=>q.kind===k&&inside(q)).length),sameWithin50ms:names.map(k=>pair(alone.filter(q=>q.kind===k).map(q=>q.peak+30),e.filter(q=>q.kind===k&&inside(q)).map(q=>q.peak),.05).matches.length),callsElsewhere:e.filter(q=>!inside(q)).length});console.log(JSON.stringify(rows.at(-1)))}
const j=JSON.parse(file(p,'utf8'));j.positiveControl=rows;save(p,JSON.stringify(j,null,1)+'\n')
