/** Keep the trained association parameters only. Use with a fresh output. */
import {writeFileSync as save} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,unseal} from './inputs.mjs'
const [path,dest]=process.argv.slice(2)
const {version,weights,digest}=unseal(path)
assert.equal(version,1)
assert.ok(weights.length===30&&weights.every(Number.isFinite))
const data=Buffer.alloc(120)
for(const [i,x] of weights.entries())data.writeFloatLE(x,4*i)
assert.equal(sha(data),digest)
const text=JSON.stringify({version,weights,digest})+'\n'
save(dest,text,{flag:'wx'})
console.log(sha(text))
