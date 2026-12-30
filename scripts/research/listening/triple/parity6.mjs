/** Byte reconstruction, damage rejection, and independent float and
 * INT8 replay of development proposals. This script never opens a label. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {load,prefix} from './correction.ts'
import {auditModel,compare} from './paired6.mjs'
import {draft} from './wire6.mjs'
import {BOTTOM} from './low-pitch.ts'
import {development,batch,priors} from './feed.mjs'

export function damage(wire){
 const binary=Buffer.from(wire.data,'base64')
 let tests=0
 function reject(b,valid=true){
    const data=b.toString('base64')
    assert.throws(()=>load({data,digest:valid?sha(b):wire.digest}))
    tests++
 }
 const flip=(i,val,valid)=>{
    const b=Buffer.from(binary)
    b[i]=val
    reject(b,valid)
 }
 for(let j=0;j<binary.length;j+=331)flip(j,binary[j]^1,false)
 for(const len of [0,1,prefix,prefix+25,binary.length-1])reject(binary.subarray(0,len))
 for(const [key,val] of [[0,0],[prefix,0],[prefix+1,0],[prefix+2,255],[prefix+3,110],
        [prefix+4,200],[prefix+6,200],[prefix+25,binary[prefix+26]]])flip(key,val,true)
 const nan=Buffer.from(binary)
 nan.writeFloatLE(NaN,prefix+25+24+24*24)
 reject(nan)
 reject(Buffer.concat([binary,Buffer.from([1])]))
 assert.throws(()=>load({...wire,data:wire.data+'\n'}))
 assert.throws(()=>load({...wire,digest:wire.digest.slice(1)}))
 return tests+2
}
export function recover(root,w){
 const row=draft(root,root,w.choice)
 assert.deepEqual(row,w)
 const heads=w.choice.banks.map(key=>unseal(join(root,key.split('/')[0]+'-head.json')))
 return auditModel(w,...heads)
}
export function verify(root,cache,selection,tag,key,panels,allClips=true){
 const {spec,lock}=held()
 const input=join(root,selection+'-wire.json')
 const v=unseal(input).rows[key]
 const model=compare({reference:spec.candidate,wire:v.wire,audit:recover(root,v)})
 const check=damage(v.wire)
 const prior=unseal(join(root,tag+'-observed.json'))
 const truth=prior.observed[key]
 assert.equal(prior.selection,sha(file(input)))
 assert.equal(v.digest,truth.digest)
 const result={}
 for(const name of panels){
    const b=batch(root,cache,name),{m}=priors(root,cache,name,b,lock)
    const raw=file(join(cache,tag+'-'+key+'-'+name+'.obs'))
    const stamp=unseal(join(root,tag+'-expected.json'))
    assert.equal(sha(raw),stamp.models[key][name].scores)
    const a=new Float64Array(raw.buffer,raw.byteOffset,raw.byteLength/8)
    let low
    if(load(v.wire).pitchBank){
       const info=unseal(join(root,name+'-low.json')),r=file(join(cache,name+'.low'))
       assert.equal(info.digest,sha(r))
       low=new Float32Array(r.buffer,r.byteOffset,r.byteLength/4)
    }
    let i=0,max=0,probes=0
    for(const {list,row,read} of b.cases()){
       const view=()=>{
          let cursor=row.offset
          return (frame,f,start)=>{
             assert.equal(frame,list[cursor-row.offset].frame)
             f.set(low.subarray(cursor*BOTTOM,(++cursor)*BOTTOM),start)
          }
       }
       const {n,trace,outcome}=model.measure(list,row.duration,read,view)
       assert.deepEqual(outcome.base,m.calls[i])
       assert.deepEqual(outcome.test,truth.sets[name].rows[i].events[1])
       assert.deepEqual(outcome.float,truth.sets[name].rows[i].float)
       assert.equal(n,row.n)
       for(let j=0;j<n;j++){
          assert.equal(trace[j*10],list[j].frame)
          for(let k=0;k<3;k++){
             const h=3*(j+row.offset)+k
             max=Math.max(max,Math.abs(a[h]-trace[j*10+7+k]),Math.abs(a[h+b.count*3]-trace[j*10+4+k]))
             probes++
          }
       }
       i++
       if(!allClips&&i>=10)break
    }
    assert(max<2e-6&&probes>0)
    if(allClips)assert.equal(probes,3*b.count)
    result[name]={max,probes,clips:i}
    console.log(name,i,probes,max,check)
 }
 return {digest:v.digest,lock,key,allClips,damageChecks:check,result}
}
if(import.meta.main){
 const [root,cache,selection,tag,key,out,...panels]=process.argv.slice(2)
 const z=verify(root,cache,selection,tag,key,panels.length?panels:development,!panels.length)
 seal(join(root,out+'.json'),z)
}
