import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {bytes,sha,seal,unseal} from './inputs.mjs'
import {associationSteps} from '../../../src/music/association.ts'
import {run} from '../../../src/music/pass.ts'
const [root,prior,head,key,dest]=process.argv.slice(2)
const {rows,group,rate:hz}=unseal(prior)
assert.notEqual(group,'jazz')
const {weights,digest,source}=unseal(head)
assert.equal(source,sha(file('src/music/association.ts')))
assert.equal(digest,sha(Float32Array.from(weights)))
const result=[]
for(const row of rows){
 const profile=new Float32Array(bytes(join(root,'compact',row.hash+'.f32')))
 assert.equal(sha(profile),row.hash)
 const sections=row.labels[key].series
 const t=performance.now()
 const scores=run(associationSteps({profile,hz,duration:row.seconds},sections,weights))
 result.push({scores,ms:performance.now()-t,id:row.id})
}
seal(dest,{result,group,key,prior:sha(file(prior)),model:sha(file(head)),source,script:sha(file('scripts/research/listening/family-predict.mjs'))})
