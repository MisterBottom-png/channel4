/** A cache of training and development observations only. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'
import {sha,seal} from '../inputs.mjs'
import {PATCH} from '../ghost/patch.ts'
import {colour,COLOUR} from './colour.ts'
import {batch,development,training} from './feed.mjs'
const code=()=>Object.fromEntries(['colour.ts','colour-cache.mjs','feed.mjs','../ghost/patch.ts']
      .map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
export function cacheColour(root,cache,key){
 const source=code(),b=batch(root,cache,key)
 const temp=new Float32Array(PATCH),output=new Float32Array(COLOUR*b.count)
 const put=colour()
 let i=0
 for(const {list,read,row} of b.cases()){
   const p=read()
   assert.equal(i,row.offset)
   for(const v of list){
      p.write(v.frame,temp)
      put(temp,output,i*COLOUR)
      i++
   }
 }
 assert.equal(i,b.count)
 assert.ok(output.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
 assert.deepEqual(code(),source)
 write(join(cache,key+'.colour'),output,{flag:'wx',mode:0o600})
 seal(join(root,key+'-colour.json'),{name:key,fold:b.fold,source:b.source,code:source,
    patch:b.patch,digest:sha(output),width:COLOUR,count:i})
 console.log(key,b.fold,i,sha(output).slice(0,12))
}
if(import.meta.main){
 const [root,cache,...rest]=process.argv.slice(2)
 for(const key of rest.length?rest:[...development,...training])cacheColour(root,cache,key)
}
