/** Compare every training descriptor with on-device math before fitting
 * or testing a replacement. No targets or release weights involved. */
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {sha,unseal,bytes,seal} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {descriptorSteps} from '../../../src/music/form-input.ts'
import {run} from '../../../src/music/pass.ts'
const [root,folds,out]=process.argv.slice(2)
const hashes=[]
for(const key of ['train','dev']){
 for(const r of unseal(join(folds,key+'.json'))){
  const src=new Float32Array(bytes(join(root,'compact',r.hash+'.f32')))
  assert.equal(sha(src),r.hash)
  const {features,extra}=run(descriptorSteps(src,44100/2048,true))
  assert.equal(sha(features),sha(file(join(root,'eval/signals',r.hash+'.f32'))),r.id)
  assert.equal(sha(extra),sha(file(join(folds,'direction',r.hash+'.f32'))),r.id)
  hashes.push(sha(features)+sha(extra))
  if(hashes.length%50===0)console.log(hashes.length)
 }
}
const report={count:hashes.length,data:sha(hashes.join('')),game:sha(file('src/music/form-input.ts')),directions:sha(file('scripts/research/listening/directions.ts'))}
console.log(report)
seal(out,report)
