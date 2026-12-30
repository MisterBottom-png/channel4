/** Choose a protocol by split in the lab. Only waveform samples reach the detector. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,unseal} from '../inputs.mjs'
import {schedule,equipment,collide,designs} from './collisions.mjs'
import {instruments,design,mix} from '../percussion/mixes.mjs'
import {signature,sample} from '../percussion/generated.mjs'
import {render} from '../percussion/density.mjs'
export const standard=['first-train','broad-train','wide-train','tough-train','room-train',
    'silent-train','density-train','first-validation','broad-validation','noise-validation','select',
    'calibrate','density-check','dry-train','solo-train','first-reserve','broad-reserve','noise-reserve','hidden']
export function reader(root,previous,id,permit=false){
 const held=['hidden','first-reserve','broad-reserve','noise-reserve','strings-fresh','stress-fresh'].includes(id)
 if(held!==permit)throw Error('Partition mismatch')
 if(Object.hasOwn(designs,id)){
    const cases=schedule(id)
    const fold=cases[0].fold
    const bank=equipment(root,previous,fold)
    const ref=join(root,'ref-'+id+'.json')
    const source=['stress-dev','strings-dev','strings-train'].includes(id)?unseal(ref):null
    if(source){
       assert.equal(source.source,bank.digest)
       assert.equal(source.generator,sha(file(new URL('./collisions.mjs',import.meta.url))))
    }
    const digests={stock:bank.digest,generator:sha(file(new URL('./collisions.mjs',import.meta.url))),
       reference:source?sha(file(ref)):null}
    return {fold,digests,length:cases.length,get(i){
        const {x,...tag}=collide(bank,cases[i])
        if(source)assert.equal(sha(x),source.rows[i].digest)
        return {x,tag,seed:cases[i].seed,reference:source?.rows[i]}
    }}
 }
 if(!standard.includes(id))throw Error('Unknown attack panel')
 const path=join(previous,id+'.json')
 const meta=unseal(path),fold=meta.fold
 const lab=!!meta.links.inventory,density=id.startsWith('density-')
 const bank=lab||density?instruments(join(previous,'stock'),fold):null
 if(bank)assert.equal(bank.digest,meta.links.inventory)
 if(!density){
   const spec=lab?design(id):signature(id)
   assert.deepEqual(meta.source,spec.source)
   assert.deepEqual(meta.rows.map(t=>t.seed),lab?spec.seeds:spec.group)
 }else assert.equal(meta.source['density.mjs'],sha(file(new URL('../percussion/density.mjs',import.meta.url))))
 return {fold,digests:{reference:sha(file(path)),stock:bank?.digest},length:meta.rows.length,get(i){
    const row=meta.rows[i],seed=row.seed
    const {x,...tag}=density?render(bank.bank,seed,fold,i):lab?mix(id,seed,bank.bank):sample(id,seed)
    assert.equal(sha(x),row.digest)
    return {x,tag,seed,reference:row}
 }}
}
