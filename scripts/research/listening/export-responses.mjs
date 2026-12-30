/** Export the locked single-pass attack detector. Never select from held
 * scores in this exporter. Predictor and runtime both scale in Float64. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {sha,unseal} from './inputs.mjs'
const [src,decision,dest]=process.argv.slice(2)
const lock=unseal(decision)
assert.equal(lock.choice,'both28i8')
assert.equal(sha(file(src)),lock.code.model)
const m=JSON.parse(file(src)).models.both28
const weights=Int8Array.from(m.weights,x=>Math.round(x/m.scale8))
assert.equal(weights.length,1263)
const product={version:2,width:m.width,outputs:m.channels,thresholds:lock.cuts[lock.choice],scale:m.scale8,
 digest:sha(weights),data:Buffer.from(weights.buffer).toString('base64')}
const {version,width,outputs,thresholds,scale,digest}=product
console.log('model',digest,'policy',sha(JSON.stringify([version,width,outputs,thresholds,scale,digest])))
save(dest,JSON.stringify(product)+'\n',{flag:'wx'})
