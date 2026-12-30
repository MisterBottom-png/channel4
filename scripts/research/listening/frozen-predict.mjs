import {sha,seal,unseal} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {vector} from './edges-input.mjs'
import {proposals} from '../../../src/music/form-model.ts'
import {recoverBorders,localize} from '../../../src/music/form-peaks.ts'
const [src,dest]=process.argv.slice(2)
const {rows,group,offset}=unseal(src)
const output=rows.map(row=>{
 const p=vector(row.p),roles=vector(row.roles)
 assert.deepEqual(row.borders,proposals(p,.75))
 const sets={empty:[],frozen:row.borders,interpolation:row.borders.map(t=>localize(p,Math.round(t*4))),doublets:recoverBorders(p,undefined,.75),adaptive:recoverBorders(p,roles)}
 return {id:row.id,hash:row.hash,seconds:row.seconds,sets}
})
seal(dest,{activations:sha(file(src)),decoder:sha(file('src/music/form-peaks.ts')),group,offset,rows:output})
