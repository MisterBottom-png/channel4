/** Registered decoder refinement using validation only and no matching
 * annotation data. The same forms of support are tried on each network. */
import {unseal,seal,sha} from './inputs.mjs'
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {field,decode} from './cycles-trial.ts'
import {vector} from './edges-input.mjs'
import {deflateRawSync} from 'node:zlib'
const [src,dest,base]=process.argv.slice(2)
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const fields=rows.map(({p,roles})=>field(vector(p),vector(roles)))
const forecasts={}
for(const opt of ['role','recur','mixed','period']){
 for(const amount of (opt==='role'?[0]:opt==='recur'?[.12,.24,.36,.48,.60,.72]:[.16,.32])){
   for(let i=46;i<=73;i++){
     const t=i/80
     forecasts[opt+Math.round(amount*100)+'_'+t+'_8']=fields.map(f=>decode(f,opt,t,amount))
   }
 }
}
const frozen=unseal(base)
assert.equal(frozen.group,'dev')
forecasts['fixed_0.75_8']=frozen.rows.map((r,j)=>{assert.equal(r.hash,rows[j].hash);return r.borders})
seal(dest,{activations:sha(file(src)),script:sha(file('scripts/research/listening/cycles-trial.ts')),
 forecasts:deflateRawSync(JSON.stringify(forecasts)).toString('base64')})
