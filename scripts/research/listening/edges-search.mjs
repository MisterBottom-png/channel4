import {unseal,seal,sha} from './inputs.mjs'
import {vector} from './edges-input.mjs'
import {geometry,trial,trials} from './edges-trials.ts'
import {strict as assert} from 'node:assert'
import {deflateRawSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
const [src,dest]=process.argv.slice(2)
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const fields=rows.map(({p,roles})=>geometry(vector(p),vector(roles)))
const forecasts={}
function run(opt,a,b){
 const forecast=fields.map(f=>trial(f,opt,a,b))
 const name=opt+'_'+a+'_'+b
 if(name==='fixed_0.75_8')assert.deepEqual(forecast,rows.map(r=>r.borders))
 forecasts[name]=forecast
}
for(const opt of trials){
 for(const gap of [2,3.5,5,6.5,8,10,12])
  for(let i=0;i<18;i++)run(opt,(450+i*25)/1000,gap)
}
const script=path=>sha(file('scripts/research/listening/'+path))
const raw=deflateRawSync(JSON.stringify(forecasts))
seal(dest,{activations:sha(file(src)),script:script('edges-search.mjs'),code:script('edges-trials.ts'),n:rows.length,forecasts:raw.toString('base64')})
console.log('Sealed',Object.keys(forecasts).length,raw.length)
