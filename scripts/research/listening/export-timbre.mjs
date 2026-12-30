/** Build a local candidate from two sealed development results.
 * No mask/labels, datasets or names are part of the production asset. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {pack} from './pack-timbre.mjs'
import {tables} from '../../../src/music/parts.ts'
import {sha,unseal} from './inputs.mjs'
import {strict as assert} from 'node:assert'
const [checkpoint,score,output]=process.argv.slice(2)
const model=pack(checkpoint)
const {mode,calibration:policy,meta}=unseal(score)
assert.equal(mode,'dev')
assert.ok([24,48].includes(model.group))
assert.ok(meta.length>=1&&meta.every(x=>x.split==='validation'&&x.checkpoint===sha(file(checkpoint))&&x.weights===model.digest))
assert.equal(tables(policy).length,17)
const digest=sha(JSON.stringify([model.digest,policy.map(({ab,op,high})=>[...ab,op,high])]))
const asset={model,policy,digest}
save(output,JSON.stringify(asset)+'\n',{flag:'wx'})
console.log(JSON.stringify({checkpoint:sha(file(checkpoint)),calibration:sha(file(score)),asset:sha(file(output)),bytes:file(output).length}))
