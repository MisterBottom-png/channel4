import {unseal,sha} from './inputs.mjs'
import {vector} from './edges-input.mjs'
import {recoverBorders} from '../../../src/music/form-peaks.ts'
import {strict as assert} from 'node:assert'
import {inflateRawSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
const [src,prediction]=process.argv.slice(2)
const before=unseal(src)
const {activations,forecasts}=unseal(prediction)
assert.equal(activations,sha(file(src)))
assert.equal(before.group,'dev')
const ref=JSON.parse(inflateRawSync(Buffer.from(forecasts,'base64')))['r16aq_0.725_8']
const selected=before.rows.map(({p,roles})=>recoverBorders(vector(p),vector(roles)))
assert.deepEqual(selected,ref)
console.log(before.rows.length,selected.flat().length,sha(JSON.stringify(selected)))
