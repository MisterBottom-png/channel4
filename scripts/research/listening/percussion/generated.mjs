/** Same nonmusical control seeds and response models as the earlier trials. */
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,unseal} from '../inputs.mjs'
import {generate as original,seeds,kinds} from '../bursts.mjs'
import {generate as broad,subset} from '../responses.mjs'
import {make,seeds as mixed} from '../nuisance.mjs'
import {partials} from './partials.mjs'
import {record} from './capture.mjs'
import {join} from 'node:path'
const source=()=>Object.fromEntries(['./generated.mjs','./partials.mjs','../bursts.mjs','../responses.mjs','../nuisance.mjs','../controls.mjs'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
export function signature(set){
 const [family,split]=set.split('-')
 if(!['train','validation','reserve'].includes(split))throw Error('Missing partition')
 const aug=['wide','tough'].includes(family)
 if(aug&&split!=='train')throw Error('No augmentation of validation or reserve probes')
 const group=family==='noise'?mixed(split):family==='broad'?subset(split):seeds(split)
 if(!['noise','broad','first','tough','wide'].includes(family))throw Error('Unrecognized group')
 return {family,split,aug,group,source:source()}
}
export function sample(set,seed){
 const [family,split]=set.split('-')
 const r=family==='broad'?broad(seed,split):family==='noise'?make(seed,split):original(seed,split)
 if(['wide','tough'].includes(family)){
    const wide=family==='wide'
    const alone=wide?seed%4!==0:seed%3===0
    if(alone){r.x.fill(0);r.events.length=0}
    partials(r.x,seed,wide)
 }
 return {x:r.x,mode:r.mode,truth:r.events.map(e=>[kinds.indexOf(e.kind),e.t])}
}
if(import.meta.main){
 const [root,dest,...sets]=process.argv.slice(2)
 for(const set of sets){
    const {family,split,aug,group,source}=signature(set)
    const raw=family==='first'?(split==='reserve'?'burst-final-reserve':'burst1-'+split):family==='broad'?(split==='reserve'?'broadR-reserve':'broad-'+split):aug?family:split==='validation'?'noise-validation':null
    const path=raw&&join(root,raw+'.json')
    const ref=path&&unseal(path).rows
    const job=record(join(dest,set),split,source,{set,prior:path?sha(file(path)):null})
    for(const [i,seed] of group.entries()){
       const {x}=sample(set,seed)
       if(ref){
          assert.equal(ref[i].seed,seed)
          if(!aug)assert.equal(ref[i].digest,sha(x))
       }
       job.take(x,seed,aug?ref[i].wide:undefined)
    }
    job.done()
 }
}
