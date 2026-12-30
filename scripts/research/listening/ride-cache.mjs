/** Freeze acoustic inputs for rapid *planning* experiments. Kept only in
 * developer scratch. Final results use new waveform browser imports. */
import {deserialize,serialize} from 'node:v8'
import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {instantiate,merge,sliceAudio,frameCount,windows} from '../../../src/music/beat-model.ts'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {samples,project,sha,seal,netFiles} from './inputs.mjs'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {layers} from '../../../src/music/layers.ts'
import {mono48k} from '../../../src/music/input.ts'
import {collectInput} from '../../../src/music/tiles.ts'
import {context} from '../../../src/music/context.ts'
import {pulses} from '../../../src/music/pulse.ts'
import {choosePulse} from '../../../src/music/tracker.ts'
import {performanceGrid} from '../../../src/music/entrances.ts'
import {listening} from '../../../src/music/listening.ts'
const [root,cache,out]=process.argv.slice(2)
mkdirSync(out,{mode:0o700})
const trial=project('.').map(x=>({...x,dir:join(root,'pcm')}))
for(const [folder,id] of [['pd','livery_stable_blues'],['stlouis','st_louis_blues']])
 trial.push({dir:join(root,folder,'pcm'),id,set:'archive'})
const rows=[]
let predict
for(const item of trial){
 const {id,set}=item
 const {a,b}=await samples('.',item.dir,item)
 const {pcm,air,guide:mono}=collectInput(a,b,true)
 const name=join(cache,id+'.bin')
 const src=existsSync(name)?file(name):null
 const {e:cached,pcm:old}=src?deserialize(src):{}
 const identical=old?sha(old)===sha(pcm)&&sha(mono48k(a,b))===sha(mono):null
 let e=cached
 if(!identical||!e){
   predict??=instantiate(netFiles('.'))
   const {length}=frameCount(mono.length)
   e=merge(length,windows(length).map(i=>predict(sliceAudio(mono,i))))
 }
 const bank=peakBank(Math.ceil(pcm.length/480),12000)
 const f=features(pcm,12000,bank)
 const {sound,expressive}=layers(f,bank.finish(),pcm,12000,air)
 const raw=pulses(f),choice=choosePulse(f,raw,e)
 const {quality,agreement,guide}=choice
 const c=context(f)
 const {p,m,timing,rests,decisions}=performanceGrid(f,c,raw,choice,e,expressive)
 const path=decisions.some(d=>d.reason==='supported guide'||d.reason==='bar subdivision'||d.reason==='anchored pairs')?'fusion':choice.path
 const timeline={...listening(f,raw,p,m,timing,rests,e),layers:sound}
 const tracking={path,quality,agreement,neural:!!e,decisions,
   supportedBeats:guide?.times??new Float32Array(0),supportedBars:guide?.downbeats??new Float32Array(0)}
 const blob=serialize({f,p,m,timing,expressive,listening:timeline,tracking})
 rows.push({id,set,sha:sha(blob),source:identical&&cached?sha(src):sha(serialize(e)),identical,seconds:f.duration})
 save(join(out,id+'.obs'),blob,{flag:'wx',mode:0o600})
 console.log(id,identical,blob.length)
}
seal(join(out,'index.json'),{rows,program:sha(file('scripts/research/listening/ride-cache.mjs'))})
