/** Freeze exact operating points and model contents explicitly. No
 * public code path loads any research intermediates. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {sha,unseal} from './inputs.mjs'
import {encode} from './pack-hierarchy.mjs'
import {identifyForm,openForm} from '../../../src/music/form-pair.ts'

export function pack(base,registry,key=registry.release){
 const source=registry.mixes?.[key]
 const components=source?Object.entries(source.weights):[[key,1]]
 assert.ok(components.length===1||components.length===2)
 const weights=components.map(([id])=>{
   const lock=registry.models.find(v=>v.id===id)
   assert.ok(lock)
   const {packed}=encode(unseal(join(base,id+'.json')))
   if(lock.expect)assert.equal(lock.expect,packed.digest)
   return packed
 })
 const primary=weights[0],secondary=weights[1]
 const mix=secondary?components[1][1]/(components[0][1]+components[1][1]):0
 const [method,cutoff,amount]=(source??registry.models.find(v=>v.id===key)).decoders.chosen
 const config={version:1,primary,secondary,mix,method,cutoff,amount}
 const asset={...config,digest:identifyForm(config)}
 openForm(asset)
 return asset
}
if(import.meta.main){
 const [base,registry,output,name]=process.argv.slice(2)
 const config=JSON.parse(file(registry))
 const asset=pack(base,config,name)
 const text=JSON.stringify(asset)+'\n'
 save(output,text,{flag:'wx'})
 console.log('Structure asset',text.length,sha(text))
}
