/** Freeze the actual analyzer output before the planner. Unlike the
 * intermediate layer experiments, every read goes through analyze().
 * Cached guide outputs are permitted only on verified byte-identical guide
 * and analysis input. The final verification uses a cold browser instead. */
import {deserialize,serialize} from 'node:v8'
import {readFileSync as file,writeFileSync as save,mkdirSync,existsSync as exists,readdirSync as ls} from 'node:fs'
import {join} from 'node:path'
import {instantiate,merge,sliceAudio,frameCount,windows} from '../../../src/music/beat-model.ts'
import {samples,project,sha,seal,netFiles} from './inputs.mjs'
import {positionedInput} from '../../../src/music/spatial.ts'
import {mono48k} from '../../../src/music/input.ts'
import {scenerySeed} from '../../../src/music/identity.ts'
import {analyze} from '../../../src/analysis.ts'
import {run} from '../../../src/music/pass.ts'
import {worldFor} from '../../../src/visual/world.ts'

const [root,cache,out,...filter]=process.argv.slice(2)
mkdirSync(out,{mode:0o700})
const trial=project('.').map(x=>({...x,dir:join(root,'pcm')}))
for(const [folder,id] of [['pd','livery_stable_blues'],['stlouis','st_louis_blues']])
 trial.push({dir:join(root,folder,'pcm'),id,set:'archive'})
const rows=[]
const inventory=()=>Object.fromEntries(['src/analysis.ts','src/math.ts','scripts/research/listening/chart-cache.mjs',
 ...ls('src/music').filter(k=>k.endsWith('.ts')).map(k=>'src/music/'+k),
 ...ls('engine').filter(k=>/\.(bin|json|wasm)$/.test(k)).map(k=>'engine/'+k)].map(k=>[k,sha(file(k))]))
const code=inventory()
let predict
for(const item of trial){
 const {id,set}=item
 if(filter.length&&!filter.includes(id)&&!filter.includes(set))continue
 const {a,b,pcmSHA256}=await samples('.',item.dir,item)
 const {pcm,air,guide:mono}=run(positionedInput(a,b,true))
 const name=join(cache,id+'.bin')
 const src=exists(name)?file(name):null
 const {e:cached,pcm:old}=src?deserialize(src):{}
 const identical=old?sha(old)===sha(pcm)&&sha(mono48k(a,b))===sha(mono):null
 let e=cached
 if(!identical||!e){
   predict??=instantiate(netFiles('.'))
   const {length}=frameCount(mono.length)
   e=merge(length,windows(length).map(i=>predict(sliceAudio(mono,i))))
 }
 const stamp=performance.now()
 const chart=analyze(pcm,12000,e,air)
 const ms=performance.now()-stamp
 if(item.file)chart.scenerySeed=scenerySeed(file(item.file))
 const raw=serialize(chart)
 const {story,layers}=chart.listening
 const perf=story.performance
 const row={id,set,sha:sha(raw),ms,seconds:chart.duration,pcmSHA256,identical,
   source:identical&&cached?sha(src):sha(serialize(e)),coast:worldFor(chart).coast,
   proposals:story.proposals.map(p=>p.time),profile:layers.parts.profile,
   phrases:perf.phrases,handoffs:perf.handovers.length}
 rows.push(row)
 save(join(out,id+'.obs'),raw,{flag:'wx',mode:0o600})
 console.log(id,identical,raw.length,row.profile,Math.round(ms),row.phrases.length,row.handoffs)
}
if(JSON.stringify(code)!==JSON.stringify(inventory()))throw Error('Analyzer changed while freezing')
seal(join(out,'index.json'),{rows,code,variant:'arrangement'})
