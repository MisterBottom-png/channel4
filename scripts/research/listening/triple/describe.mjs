/** Emit posteriors and feature statistics only. No target access. */
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {sha,seal} from '../inputs.mjs'
import {PATCH} from '../ghost/patch.ts'
import {held} from '../ghost/nomination.mjs'
import {training,development,batch,priors} from './feed.mjs'
import {bands,D,local} from './bands.ts'
const sources=()=>Object.fromEntries(['bands.ts','feed.mjs','describe.mjs'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
function write(root,cache,keys){
 const code=sources(),start=performance.now()
 const {lock}=held()
 const raw=new Float32Array(PATCH),observe=bands()
 for(const key of keys){
    const b=batch(root,cache,key)
    const {m,scores}=priors(root,cache,key,b,lock)
    const result=new Float32Array(D*b.count)
    for(const {row,list,read} of b.cases()){
       const v=scores.subarray(3*row.offset,3*(row.offset+row.n)),context=local(list,v)
       const view=read()
       for(const [i,t] of list.entries()){
          const j=D*(i+row.offset),f=result.subarray(j,j+D)
          view.write(t.frame,raw)
          observe(raw,t.values,f)
          context(i,f)
       }
    }
    assert(result.every(t=>Number.isFinite(t)&&Math.abs(t)<2))
    assert.deepEqual(sources(),code)
    put(join(cache,key+'.vectors'),result,{mode:0o600,flag:'wx'})
    seal(join(root,key+'-vectors.json'),{code,lock,source:b.source,patch:b.patch,probability:m.probability,
       fold:b.fold,width:D,n:b.count,digest:sha(result)})
    console.log(key,b.count,Math.round((performance.now()-start)/1000))
 }
}
if(import.meta.main){
 const [root,cache,group]=process.argv.slice(2)
 write(root,cache,group==='original'?[...development,...training.slice(0,-1)]:group==='addition'?['add-train']:[])
}
