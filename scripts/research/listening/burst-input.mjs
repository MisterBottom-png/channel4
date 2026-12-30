/** Observation creation has no access to event timestamps. */
import {generate,seeds} from './bursts.mjs'
import {collectInput} from '../../../src/music/tiles.ts'
import {transientInputs} from '../../../src/music/transients.ts'
import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [split,dest]=process.argv.slice(2)
const code=Object.fromEntries(['src/music/tiles.ts','src/music/input.ts','src/music/transients.ts','scripts/research/listening/bursts.mjs','scripts/research/listening/burst-input.mjs'].map(k=>[k,sha(file(k))]))
const rows=[]
for(const seed of seeds(split)){
 const {x}=generate(seed,split)
 const start=performance.now(),{pcm,air}=collectInput(x)
 const filtered=performance.now()
 const wide=transientInputs(pcm,12000,air)
 const expanded=performance.now()
 const basic=transientInputs(pcm,12000)
 const end=performance.now()
 const pack=list=>list.map(x=>[x.frame,...x.values])
 rows.push({seed,digest:sha(x),duration:pcm.length/12000,ms:[filtered-start,expanded-filtered,end-expanded],wide:pack(wide),basic:pack(basic)})
 console.log(seed,wide.length,basic.length)
}
seal(dest,{split,code,rows})
