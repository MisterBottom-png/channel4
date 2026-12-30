/** Store detector output, never PCM or the reference events. Stages
 * downstream of this point can be evaluated on the very same signals. */
import {serialize} from 'node:v8'
import {readFileSync as file,writeFileSync as save,mkdirSync,readdirSync as ls} from 'node:fs'
import {join} from 'node:path'
import {instantiate,merge,sliceAudio,frameCount,windows} from '../../../src/music/beat-model.ts'
import {sha,seal,netFiles} from './inputs.mjs'
import {positionedInput} from '../../../src/music/spatial.ts'
import {analyze} from '../../../src/analysis.ts'
import {run} from '../../../src/music/pass.ts'
import {generate,roster} from './dialogue.mjs'
const [fold,n,dir]=process.argv.slice(2)
mkdirSync(dir,{mode:0o700})
const paths=['src/analysis.ts','scripts/research/listening/dialogue-input.mjs','scripts/research/listening/dialogue.mjs',
 ...ls('src/music').filter(s=>s.endsWith('.ts')).map(s=>'src/music/'+s),
 ...ls('engine').filter(k=>/\.(bin|json|wasm)$/.test(k)).map(k=>'engine/'+k)]
const inventory=()=>Object.fromEntries(paths.map(k=>[k,sha(file(k))]))
const code=inventory()
const predict=instantiate(netFiles('.'))
const rows=[]
for(const [i,{seed,kind}] of roster(fold,+n).entries()){
 const {x}=generate(seed,kind)
 const {pcm,air,guide}=run(positionedInput(x,undefined,true))
 const {length}=frameCount(guide.length)
 const e=merge(length,windows(length).map(i=>predict(sliceAudio(guide,i))))
 const chart=analyze(pcm,12000,e,air)
 const raw=serialize(chart)
 const id=String(i).padStart(3,'0')
 save(join(dir,id+'.obs'),raw,{flag:'wx',mode:0o600})
 rows.push({id,input:sha(x),digest:sha(raw),length:raw.length})
 console.log(id,raw.length)
}
if(JSON.stringify(code)!==JSON.stringify(inventory()))throw Error('Invalidated analysis')
seal(join(dir,'index.json'),{code,fold,n:+n,rows})
