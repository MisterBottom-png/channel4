import {testTone,toneScenes} from './tone-controls.mjs'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {voices,extend} from '../../../src/music/voices.ts'
import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [split,dest]=process.argv.slice(2)
const code=Object.fromEntries(['features','peaks','voices'].map(k=>[k,sha(file('src/music/'+k+'.ts'))]))
const rows=[]
const cases=split==='appendix'?[0,.15,.25,.35,.45,.6].map(amp=>[0,'pedal',amp]):
  (split==='reserve'?[2003,2019,2035,2051]:[113,129,145]).flatMap(start=>toneScenes.map((k,i)=>[start+i,k,null]))
for(const [seed,kind,amp] of cases){
 const {x,rate}=testTone(seed,kind,amp)
 const bank=peakBank(x.length/480,rate)
 const old=features(x,rate,bank)
 const peaks=bank.finish(),maps={}
 const times=x.length/120
 const take=a=>Array.from(a)
 const read=x=>({p:take(extend(x.pitch,times,true)),v:take(extend(x.presence,times)),d:take(extend(x.direction,times))})
 maps.legacy={lead:{p:take(old.register),v:take(old.voicing),d:take(old.contour)}}
 for(const v of ['path','blend','track','string']){
   const {lead,rival,bass}=voices(peaks,v)
   maps[v]={lead:read(lead),rival:read(rival),bass:read(bass)}
 }
 rows.push({seed,kind,amp,digest:sha(x),tuning:peaks.tuning,maps})
}
seal(dest,{code,split,rows})
