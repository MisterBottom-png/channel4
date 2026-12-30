import {unseal,seal,sha} from './inputs.mjs'
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {field,changes,decode} from './cycles-trial.ts'
import {vector} from './edges-input.mjs'
import {deflateRawSync} from 'node:zlib'
const [src,dest]=process.argv.slice(2)
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const fields=rows.map(({p,roles})=>field(vector(p),vector(roles)))
const forecasts={}
for(const opt of changes)for(const amount of (opt==='role'?[0]:[.06,.16,.28,.44])){
 for(let i=23;i<=37;i++){
   const t=i/40
   forecasts[opt+Math.round(amount*100)+'_'+t+'_8']=fields.map(f=>decode(f,opt,t,amount))
 }
}
if(rows[0].borders)forecasts['fixed_0.75_8']=rows.map(r=>r.borders)
seal(dest,{activations:sha(file(src)),script:sha(file('scripts/research/listening/cycles-trial.ts')),
 forecasts:deflateRawSync(JSON.stringify(forecasts)).toString('base64')})
