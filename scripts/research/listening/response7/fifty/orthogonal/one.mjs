import {strict as assert} from 'node:assert'
import {packet} from '../../cache.mjs'
import {sourceBank,design} from '../../scenes.mjs'
import {paired} from '../../paired.ts'
import {conditional,evidence,propose} from './conditional.ts'
const [lab,base]=process.argv.slice(2)
const stock=sourceBank(lab,'train')
const {value:q}=packet(base,stock,design('train',30)).next()
const {checks,bank,edits}=evidence(q.a.signal)
assert.deepEqual(edits,paired(q.a.signal))
const filtered=conditional(q.a.signal,edits)
assert.deepEqual(filtered,propose(q.a.signal))
assert(filtered.every(x=>edits.includes(x)))
assert.deepEqual(filtered.filter(x=>x.k!==1),edits.filter(x=>x.k!==1))
assert.equal(edits.length-filtered.length,2)
assert.deepEqual(conditional(q.a.signal,[]),[])
console.log('possible competitors',bank)
const short=(k,x)=>typeof x==='number'?Math.round(1e4*x)/1e4:x
for(const row of checks)console.log(JSON.stringify(row,short))
