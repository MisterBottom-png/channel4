/** Collect the before state without exposing even aggregate performance.
 * Store only anonymous timing observations, a digest and two pulse vectors
 * per synthetic test. Recompute the frontend and verify hashes on replay. */
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,netFiles,moduleAt} from './inputs.mjs'
import {generate,roster} from './dialogue.mjs'
import {pack} from './edges-input.mjs'
const [root,dest,size='8']=process.argv.slice(2)
const model=await moduleAt(root,'src/music/beat-model.ts')
const {analyze}=await moduleAt(root,'src/analysis.ts')
const {positionedInput}=await moduleAt(root,'src/music/spatial.ts')
const {run}=await moduleAt(root,'src/music/pass.ts')
const paths=['src/analysis.ts','src/spectrum.ts','src/math.ts',
 ...ls(join(root,'src/music')).filter(x=>x.endsWith('.ts')).map(x=>'src/music/'+x),
 ...ls(join(root,'engine')).filter(x=>x.endsWith('.wasm')||x.endsWith('.bin')||x.endsWith('.json')).map(x=>'engine/'+x)]
const inventory=()=>Object.fromEntries(paths.map(x=>[x,sha(file(join(root,x)))]))
const code=inventory()
const net=model.instantiate(netFiles(root))
const rows=[]
for(const [i,{kind,seed}] of roster('reserve',+size).entries()){
 const {x}=generate(seed,kind)
 const start=performance.now()
 const {pcm,guide,air}=run(positionedInput(x,undefined,true))
 const {length}=model.frameCount(guide.length)
 const e=model.merge(length,model.windows(length).map(j=>net(model.sliceAudio(guide,j))))
 const before=performance.now()
 const a=analyze(pcm,12000,e,air)
 const ms=performance.now()-before
 rows.push({id:String(i).padStart(3,'0'),ms,frontend:before-start,seconds:a.duration,input:sha(x),pcm:sha(pcm),
   guide:sha(guide),beat:pack(e.beat),bar:pack(e.bar),beats:sha(a.beats),bars:sha(a.downbeats),
   sections:a.sections.slice(1).map(s=>s.start),lifts:a.sections.filter(s=>s.launch).map(s=>s.start),
   chroma:a.listening.story.proposals.map(p=>p.time)})
 console.log(rows.length)
}
if(JSON.stringify(code)!==JSON.stringify(inventory()))throw Error('Different before implementation')
seal(dest,{fold:'reserve',n:+size,rows,code,generator:sha(file('scripts/research/listening/dialogue.mjs')),script:sha(file(new URL(import.meta.url)))})
