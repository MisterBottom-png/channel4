/** Permit just the previously registered training and development sets.
 * Calculates frozen responses on PCM-derived fields without annotations. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {attach} from '../ghost/duet.ts'
import {PATCH} from '../ghost/patch.ts'
import {pack} from '../percussion/forecast.mjs'
export const development=['first-validation','broad-validation','select','density-check','noise-validation','strings-dev',
                   'stress-dev','calibrate','contrast-dev','wire-dev','add-dev','kit-dev']
export const training=['first-train','broad-train','wide-train','tough-train','room-train','silent-train','density-train',
             'stress-train','strings-train','contrast-train','wire-train','exchange-train','repeat-train','add-train']
const fresh=['add-dev','kit-dev','add-train']
const at=name=>sha(file(new URL(name,import.meta.url)))
export function paths(root,cache,key){
 const fold=training.includes(key)?'train':'validation'
 assert(fold==='train'||development.includes(key))
 const here=fresh.includes(key),coupled=key.startsWith('wire-')
 const folder=here?root:join(root,'..',coupled?'ghost':'quiet/features')
 const blobs=here?cache:join(cache,coupled?'../ghost':'..')
 return {fold,path:join(folder,key),raw:join(blobs,key+'.f32'),
    patchMeta:join(here?root:join(root,'../ghost'),key+'-patch.json'),
    patchPath:join(here?cache:join(cache,'../ghost'),key+'.patch')}
}
function binary(path,digest,Kind){
 const b=file(path)
 assert.equal(sha(b),digest)
 return new Kind(b.buffer,b.byteOffset,b.byteLength/Kind.BYTES_PER_ELEMENT)
}
export function batch(root,cache,key){
 const {fold,path,raw,patchMeta,patchPath}=paths(root,cache,key)
 const fi=path+'.json'
 const a=unseal(fi),z=unseal(patchMeta)
 const source=sha(file(fi)),patch=sha(file(patchMeta))
 for(const m of [a,z]){
    assert.equal(m.name,key)
    assert.equal(m.fold,fold)
    assert.equal(m.count,a.count)
 }
 assert.equal(a.width,361);assert.equal(z.width,PATCH);assert.equal(z.source,source)
 const x=binary(raw,a.digest,Float32Array),m=binary(patchPath,z.digest,Float32Array)
 assert.equal(x.length,362*a.count)
 assert.equal(m.length,PATCH*a.count)
 return {source,patch,path,fold,count:a.count,rows:a.rows,*cases(){
    let start=0
    for(const row of a.rows){
       assert.equal(row.offset,start);start+=row.n
       const list=Array.from({length:row.n},(_,i)=>{
           const j=362*(row.offset+i)
           return {frame:x[j],values:x.subarray(j+1,j+362)}
       })
       function read(){
          let u=0
          return {write(frame,out){
              assert.equal(frame,list[u].frame)
              const j=PATCH*(row.offset+u++)
              out.set(m.subarray(j,j+PATCH))
          }}
       }
       yield {list,read,row}
    }
    assert.equal(start,a.count)
 }}
}
export function priors(root,cache,key,b,lock){
 const m=unseal(join(root,key+'-prior.json'))
 assert.equal(m.lock,lock)
 assert.equal(m.source,b.source)
 assert.equal(m.patch,b.patch)
 assert.equal(m.code,at('./feed.mjs'))
 const scores=binary(join(cache,key+'.prior'),m.probability,Float64Array)
 assert.equal(scores.length,3*b.count)
 return {m,scores}
}
function record(root,cache,names){
 const {lock,spec}=held()
 const model=attach(spec.candidate)
 const first=performance.now(),code=at('./feed.mjs')
 for(const key of names){
    const b=batch(root,cache,key),out=new Float64Array(b.count*3)
    const calls=[]
    let cursor=0
    for(const {list,read,row} of b.cases()){
       assert.equal(cursor,3*row.offset)
       const hits=model.infer(list,row.duration,read,s=>{out.set(s,cursor);cursor+=3})
       calls.push(pack(hits))
    }
    assert.equal(cursor,out.length)
    assert.equal(code,at('./feed.mjs'))
    const probability=sha(out)
    if(development.includes(key)&&!fresh.includes(key)){
       const prior=unseal(join(root,'../ghost/weighttest-observed.json'))
       assert.equal(probability,prior.measures[key].int4.digest)
    }
    put(join(cache,key+'.prior'),out,{mode:0o600,flag:'wx'})
    seal(join(root,key+'-prior.json'),{lock,code,source:b.source,patch:b.patch,probability,calls})
    console.log(key,b.count,calls.reduce((n,h)=>n+h.length,0),Math.round((performance.now()-first)/1000))
 }
}
if(import.meta.main)record(process.argv[2],process.argv[3],process.argv.slice(4))
