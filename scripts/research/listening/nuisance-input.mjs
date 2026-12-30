/** Candidate observations only. Do not retain the test waveform. */
import {readFileSync as file} from 'node:fs'
import {seeds as subset,make as generate} from './nuisance.mjs'
import {collectInput} from '../../../src/music/tiles.ts'
import {transientInputs} from '../../../src/music/transients.ts'
import {seal,sha} from './inputs.mjs'
const [split,dest]=process.argv.slice(2)
const code=Object.fromEntries(['src/music/tiles.ts','src/music/input.ts','src/music/transients.ts','scripts/research/listening/responses.mjs',
  'scripts/research/listening/nuisance-input.mjs','scripts/research/listening/nuisance.mjs'].map(k=>[k,sha(file(k))]))
const rows=[]
for(const seed of subset(split)){
 const {x}=generate(seed,split)
 const {pcm,air}=collectInput(x)
 const a=transientInputs(pcm,12000,air)
 rows.push({seed,digest:sha(x),duration:pcm.length/12000,wide:a.map(t=>[t.frame,...t.values])})
 if(rows.length%16===0)console.log(split,rows.length)
}
seal(dest,{split,code,rows})
