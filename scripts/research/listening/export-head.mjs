/** Export the selected head as local FP16 coefficients. Node 24 only.
 * Exclude training data, labels and teacher information from the payload. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {sha} from './inputs.mjs'
import {strict as assert} from 'node:assert'
const [model,validation,dest,field='shared']=process.argv.slice(2)
const report=JSON.parse(file(validation)),source=JSON.parse(file(model))
assert.equal(report.split,'validation')
assert.equal(sha(file(model)),report.code.weights)
const selected=source.models[field]
const numbers=new Float16Array(selected.weights)
const raw=Buffer.from(numbers.buffer)
assert.equal(raw[0],new Uint8Array(numbers.buffer)[0])
assert.ok([...numbers].every(Number.isFinite))
const data={version:1,width:selected.width,outputs:3,thresholds:report.selection[field],
  digest:sha(raw),data:raw.toString('base64')}
save(dest,JSON.stringify(data)+'\n',{flag:'wx'})
console.log(data.digest,raw.length,data.thresholds)
