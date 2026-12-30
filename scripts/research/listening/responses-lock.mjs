/** Freeze the smallest tied network before opening the new reserve.
 * Run also for byte-for-byte regeneration of the decision on this host. */
import {strict as assert} from 'node:assert'
import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [src,dest]=process.argv.slice(2)
const {eligible,results,cuts,split,code}=unseal(src)
assert.equal(split,'validation')
const choice='both28i8',vs=['old','signal',choice,'both28','both14','new14','broad14p75','both0']
const first=eligible[0]
assert.equal(first,'both28')
assert.ok(eligible.includes(choice)&&results[first].score-results[choice].score<=.002)
assert.equal(code.model,'0b8a2b2212cbea726cabba7962d67d4535e516180a7499693f4a1b25b847a490')
assert.deepEqual(cuts[choice],[.7,.7,.8])
seal(dest,{choice,code:{model:code.model,prior:code.prior},cuts:Object.fromEntries(vs.map(k=>[k,cuts[k]])),
 script:sha(file(new URL(import.meta.url)))})
