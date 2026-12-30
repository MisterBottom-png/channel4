/** Prevent test-fold selection. Save all decisions, not only scores for a
 * preferred operating point. Uniform neighborhood, no meter or genre key. */
import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {graph,solveG} from './interval-trial.ts'
import {roster,vector} from './edges-input.mjs'
import {deflateRawSync} from 'node:zlib'
const [root,base,src,dest]=process.argv.slice(2)
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const {records,descriptor,rate}=roster(root,base,'dev')
const features=rows.map(({p,roles,hash},i)=>{
 const x=descriptor(records[i])
 assert.equal(sha(x),hash)
 return graph(vector(p),vector(roles),x,rate)
})
const forecasts={}
for(const v of ['path','same','near','strength','analog','snap','coherent','large','partial']){
  for(const z of (v==='snap'?[0,.5,1,1.5]:[.08,.16,.28,.40])){
    for(let i=53;i<=72;i++){
      const cut=i/80
      forecasts[v+Math.round(z*100)+'_'+cut+'_8']=features.map(g=>solveG(g,v,cut,z))
    }
  }
  console.log(v,Object.keys(forecasts).length)
}
const frozen=unseal(base+'/edges-dev.json')
forecasts['fixed_0.75_8']=frozen.rows.map((r,j)=>{assert.equal(r.hash,rows[j].hash);return r.borders})
seal(dest,{activations:sha(file(src)),script:sha(file('scripts/research/listening/interval-trial.ts')),
 forecasts:deflateRawSync(JSON.stringify(forecasts)).toString('base64')})
