import {readFileSync as file} from 'node:fs'
import {deserialize} from 'node:v8'
import {join} from 'node:path'
import {unseal,sha} from './inputs.mjs'
import {strict as assert} from 'node:assert'
import {context} from '../../../src/music/context.ts'
export function* observations(root,filter=[]){
 const {rows}=unseal(join(root,'index.json'))
 for(const [i,row] of rows.entries()){
   if(filter.length&&!filter.includes(row.set)&&!filter.includes(row.id))continue
   const blob=file(join(root,row.id+'.obs'))
   assert.equal(sha(blob),row.sha)
   const record=deserialize(blob)
   yield {...record,c:context(record.f),id:row.id,set:row.set,index:i,digest:row.sha}
 }
}
