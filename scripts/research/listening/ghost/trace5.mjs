/** Measured probabilities from the three fixed controls and the nominee,
 * retaining the full proposal clock. No labels are loaded in this pass. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as write} from 'node:fs'
import {seal,sha,unseal} from '../inputs.mjs'
import {players} from '../quiet/replay.ts'
import {inputs} from './confirm.mjs'
import {pack} from '../percussion/forecast.mjs'
import {attach} from './duet.ts'
import {held} from './nomination.mjs'

const [root,cache,name,run]=process.argv.slice(2)
const {spec,lock,data}=held()
const prev=unseal(join(root,'previous-dev.json'))
const registered=unseal(join(root,run+'-predictions.json'))
assert.equal(sha(file(join(root,run+'-predictions.json'))),spec.measured.predictions)
const forecast=registered.observed[spec.key]
const preview=unseal(join(root,'..','quiet','wire-safe.json')).choices['counterBody-i8-naturalstrict'].wire
const runner=players({...data,candidate:preview})
const nominee=attach(spec.candidate)
const cuts={old:runner.cuts.old,reference:runner.cuts.reference,preview:runner.cuts.next,nominee:nominee.cuts}
const records={}
for(const [panel,h] of Object.entries(prev.rows)){
    const b=inputs(root,cache,panel)
    assert.equal(b.source,h.source);assert.equal(b.patch,h.patch)
    const probabilities=new Float64Array(4*b.count*3)
    let i=0
    for(const {list,row,read} of b.cases()){
       let j=0
       for(const name of Object.keys(cuts)){
           let index=(j*b.count+row.offset)*3
           function observe(probs){
               for(const p of probs){
                   assert.ok(p>=0&&p<=1)
                   probabilities[index++]=p
               }
           }
           const events=j===3?nominee.infer(list,row.duration,read,observe)
                             :runner.predict(name==='preview'?'next':name,list,row.duration,observe)
           assert.deepEqual(pack(events),(j===3?forecast.events:prev.events[name])[panel][i])
           assert.equal(index,(j*b.count+row.offset+row.n)*3)
           j++
       }
       i++
    }
    const raw=Buffer.from(probabilities.buffer)
    write(join(cache,name+'-'+panel+'.prob'),raw,{flag:'wx',mode:0o600})
    records[panel]={...h,n:b.count,digest:sha(raw)}
    console.log(panel,b.count)
}
seal(join(root,name+'.json'),{lock,records,cuts,methods:Object.keys(cuts),script:sha(file(new URL(import.meta.url)))})
