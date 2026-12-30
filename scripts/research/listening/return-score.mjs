import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {quantile} from './metrics.mjs'
const [src,dest]=process.argv.slice(2)
const {rows,set,code}=unseal(src)
const ph={}
for(const kind of new Set(rows.map(r=>r.kind))){
 const examples=rows.filter(r=>r.kind===kind),n=examples.length
 const present=examples.filter(r=>r.found),reliable=present.filter(r=>r.found.support>=.58)
 const expected=!['single','reorder','drums','different','same-band'].includes(kind)
 ph[kind]={n,expected,matched:present.length,reliable:reliable.length,
  shift:reliable.filter(r=>(r.found.shift+12)%12===r.expectedShift).length,median:quantile(examples.map(r=>r.found?.support??0))}
 console.log(kind,n,present.length,reliable.length,ph[kind].shift,ph[kind].median)
}
seal(dest,{set,ph,code:{...code,predictions:sha(file(src)),score:sha(file('scripts/research/listening/return-score.mjs'))}})
