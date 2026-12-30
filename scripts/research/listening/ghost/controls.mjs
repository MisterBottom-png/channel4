/** Registered controls for attribution. Re-evaluate directly on the
 * archived pre-classification features. No performance or reserved panel. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {seal,sha,unseal} from '../inputs.mjs'
import {players} from '../quiet/replay.ts'
import {inputs} from './confirm.mjs'
import {pack} from '../percussion/forecast.mjs'
const [root,cache,out]=process.argv.slice(2)
const before=join(import.meta.dirname,'../percussion/DECISION.json')
const prior=unseal(before)
const reference=prior.methods[prior.primary]
const p=join(root,'..','quiet','wire-safe.json')
const candidate=unseal(p).choices['counterBody-i8-naturalstrict'].wire
const runner=players({candidate,reference})
const events={old:{},reference:{},preview:{}}
const rows={}
const panels=['first-validation','broad-validation','select','density-check','noise-validation','strings-dev',
          'stress-dev','calibrate','contrast-dev','wire-dev']
for(const panel of panels){
   const b=inputs(root,cache,panel)
   rows[panel]={source:b.source,patch:b.patch}
   for(const e of Object.values(events))e[panel]=[]
   for(const {list,row} of b.cases()){
       for(const name of Object.keys(events)){
           const r=runner.predict(name==='preview'?'next':name,list,row.duration)
           events[name][panel].push(pack(r))
       }
   }
   console.log(panel,b.count)
}
assert.equal(sha(file(before)),'05c68bf63434d8c7aa80e92fb1675a4d7467bc000b6ec286e4fe3772e3aa6247')
const files=['controls.mjs','confirm.mjs','../quiet/replay.ts','../quiet/fair.ts','../quiet/response.ts',
 '../percussion/forecast.mjs','../../../../src/music/transients.ts','../../../../engine/hits.json']
const code=Object.fromEntries(files.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
seal(join(root,out+'.json'),{code,prior:sha(file(before)),preview:sha(file(p)),events,rows})
