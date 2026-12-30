import {readFileSync as file} from 'node:fs'
import {inflateRawSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from './inputs.mjs'
import {run} from '../../../src/music/pass.ts'
import {intervalSteps} from '../../../src/music/form-intervals.ts'
import {roster,vector} from './edges-input.mjs'
const [root,base,src,after,dest]=process.argv.slice(2)
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const {records,descriptor,rate}=roster(root,base,group)
const {forecasts,activations}=unseal(after)
assert.equal(activations,sha(file(src)))
const predictions=JSON.parse(inflateRawSync(Buffer.from(forecasts,'base64')))
const ms=[],parity=[]
for(const [i,t] of rows.entries()){
  const x=descriptor(records[i])
  assert.equal(sha(x),t.hash)
  const p=vector(t.p),r=vector(t.roles)
  const started=performance.now()
  for(const [method,cut] of [['coherent',.75],['analog',.7875],['coherent',.725]]){
    const y=run(intervalSteps(p,r,x,rate,cut,.08,method))
    assert.deepEqual(y,predictions[method+'8_'+cut+'_8'][i])
    parity.push(sha(JSON.stringify(y)))
  }
  ms.push((performance.now()-started)/3)
}
console.log(parity.length,'equal')
seal(dest,{activations,source:sha(file('src/music/form-intervals.ts')),script:sha(file(new URL(import.meta.url))),expected:sha(file(after)),ms,parity})
