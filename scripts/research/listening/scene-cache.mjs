/** Freeze developer observations before planning, including a separate
 * reference-blind generated-input path for fast ablations. */
import {writeFileSync as save,mkdirSync,readFileSync as file} from 'node:fs'
import {serialize} from 'node:v8'
import {join} from 'node:path'
import {sha,seal} from './inputs.mjs'
import {scene,sceneCases} from './scenes.mjs'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {layers} from '../../../src/music/layers.ts'
import {collectInput} from '../../../src/music/tiles.ts'
import {context} from '../../../src/music/context.ts'
import {pulses} from '../../../src/music/pulse.ts'
import {choosePulse} from '../../../src/music/tracker.ts'
import {performanceGrid} from '../../../src/music/entrances.ts'
import {listening} from '../../../src/music/listening.ts'
const [dest,num,...filter]=process.argv.slice(2)
mkdirSync(dest,{mode:0o700})
const rows=[]
for(const [seed,k] of sceneCases('dev',Number(num))){
 if(filter.length&&!filter.includes(k))continue
 const id=seed+'-'+k
 const {x}=scene(seed,k)
 const {pcm,air}=collectInput(x)
 const bank=peakBank(Math.ceil(pcm.length/480),12000)
 const f=features(pcm,12000,bank)
 const {sound,expressive}=layers(f,bank.finish(),pcm,12000,air)
 const raw=pulses(f),choice=choosePulse(f,raw)
 const {quality,agreement,guide}=choice
 const c=context(f)
 const {p,m,timing,rests,decisions}=performanceGrid(f,c,raw,choice,undefined,expressive)
 const timeline={...listening(f,raw,p,m,timing,rests),layers:sound}
 const tracking={path:choice.path,quality,agreement,neural:false,decisions,
   supportedBeats:guide?.times??new Float32Array(0),supportedBars:guide?.downbeats??new Float32Array(0)}
 const blob=serialize({f,p,m,timing,expressive,listening:timeline,tracking})
 rows.push({id,set:k,sha:sha(blob),source:sha(x),seconds:f.duration})
 save(join(dest,id+'.obs'),blob,{flag:'wx',mode:0o600})
 console.log(id,blob.length)
}
seal(join(dest,'index.json'),{rows,program:sha(file('scripts/research/listening/scene-cache.mjs'))})
