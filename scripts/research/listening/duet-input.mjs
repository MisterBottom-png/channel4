import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {serialize} from 'node:v8'
import {cases,scene} from './duets.mjs'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {voices} from '../../../src/music/voices.ts'
import {seal,sha} from './inputs.mjs'
const [split,dest]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const rows=[]
for(const spec of cases(split)){
 const {pcm,rate}=scene(spec)
 const bank=peakBank(Math.ceil(pcm.length/480),rate)
 features(pcm,rate,bank)
 const p=bank.finish(),{lead,rival}=voices(p)
 const bytes=serialize({lead,rival})
 const id=rows.length
 rows.push({id,digest:sha(bytes),content:sha(pcm)})
 save(join(dest,id+'.obs'),bytes,{mode:0o600,flag:'wx'})
 if(id%36===0)console.log('observation',id)
}
seal(join(dest,'index.json'),{split,rows,code:Object.fromEntries(['src/music/peaks.ts','src/music/voices.ts','src/music/features.ts','scripts/research/listening/duets.mjs','scripts/research/listening/duet-input.mjs'].map(k=>[k,sha(file(k))]))})
