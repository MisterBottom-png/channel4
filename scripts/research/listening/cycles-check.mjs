import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {deserialize} from 'node:v8'
import {rotations} from '../../../src/music/cycles.ts'
import {localFormSteps} from '../../../src/music/form-local.ts'
import {observations} from './ride-input.mjs'
import {run} from '../../../src/music/pass.ts'
const [src,dest,...filter]=process.argv.slice(2)
const records=[]
for(const {expressive:f,m,listening,timing,id} of observations(src,filter)){
 const d=deserialize(file(join(src,'../story2',id+'.obs'))).listening.story.changes
 const proposal=run(localFormSteps(f.chroma,25))
 const candidates=rotations(f,m,listening.layers,timing,d,proposal)
 records.push({id,candidates})
 for(const {support,period,phase,entries} of candidates)
 console.log(id,period,phase,support.toFixed(2),entries.map(x=>x.start.toFixed(2)+'@'+x.support.toFixed(2)).join(' '))
}
seal(dest,{records,code:sha(file('src/music/cycles.ts'))})
