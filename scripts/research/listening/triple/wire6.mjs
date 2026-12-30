/** Export the entire model including feature selection, quantizer,
 * cutoffs, corrections, versioning, digest, text envelope and LF.
 * Reject any classifier that cannot be rebuilt from the stored floats. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,unseal,seal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {load,prefix} from './correction.ts'
import {training} from './feed.mjs'
const code=k=>sha(file(new URL(k,import.meta.url)))
export function even(z){
 const v=Math.floor(z),r=z-v
 return r<.5?v:r>.5?v+1:v+(v&1)
}
export function quantize(m){
 const {float,config:c}=m
 assert.equal(float.length,2)
 const parts=[]
 let width=c.columns.length
 for(const [w,b] of float){
    const n=b.length
    assert.equal(w.length,width)
    assert(w.every(row=>row.length===n))
    const s=b.map((_,j)=>Math.fround(Math.max(1e-10,Math.max(...w.map(t=>Math.abs(t[j])))/127)))
    const q=w.flatMap(row=>row.map((z,j)=>{
       assert.equal(Math.fround(z),z)
       return Math.max(-127,Math.min(127,even(Math.fround(z/s[j]))))
    }))
    parts.push(Buffer.from(q))
    const floats=Buffer.alloc(n*8)
    for(const [i,t] of s.concat(b).entries()){
       assert(Number.isFinite(t))
       floats.writeFloatLE(t,4*i)
    }
    parts.push(floats)
    width=n
 }
 const raw=Buffer.concat(parts)
 assert.equal(raw.length,m.bytes)
 assert.equal(sha(raw),m.payload)
 assert.equal(raw.toString('base64'),m.int8)
 return raw
}
export function make(main,bass,point,timing=0,upperOnly=false){
 const {spec,lock}=held()
 const raw=Buffer.from(spec.candidate.data,'base64')
 assert.equal(raw.length,prefix);assert.equal(spec.bytes,8568)
 const low=!!bass,a=main.config,c=bass?.config
 assert.deepEqual([a.columns.length,a.width,a.outputs],[24,24,[1,2]])
 if(c)assert.deepEqual(c.outputs,[0])
 assert([0,1,2].includes(timing)&&(!upperOnly||timing>0&&low))
 const flags=(timing<<6)|point.reduce((v,p,k)=>v|(p[6]<<(k+1)),+low|(c?.lowPitch?16:0)|(a.colour?32:0))
 if(a.colour){
    assert.equal(a.featureCode,code('dye6.py'))
    assert.equal(a.task,code('screen6.py'))
 }else assert(a.columns.every(j=>j<192))
 if(c?.lowPitch){
    assert.equal(c.featureCode,code('pitch6.py'))
    assert.equal(c.task,code('envelope6.py'))
 }else if(c?.featureCode)assert.equal(c.featureCode,code('envelope6.py'))
 for(const h of [main,...bass?[bass]:[]]){
    assert(h.config.columns.every(j=>Number.isInteger(j)&&j>=0&&j<256))
    assert.equal(h.lock,lock)
    assert.deepEqual(Object.keys(h.inputs),training)
    assert.equal(h.config.skip,Math.round(h.config.skip*100)/100)
    for(const [k,d] of Object.entries(h.code))assert.equal(code(k),d)
 }
 const extra=[84,54,flags,Math.round(100*(c?.skip||0))|(upperOnly?128:0),Math.round(100*a.skip),c?.columns.length??0,c?.width??0]
 assert.equal(point.length,3)
 for(const op of point){
    assert.equal(op.length,7)
    assert([0,1].includes(op[6]))
    for(const v of op.slice(0,6)){
       const z=v*16
       assert.ok(Number.isInteger(z)&&Math.abs(z)<=127)
       extra.push(z)
    }
 }
 assert.equal(extra.length,25)
 const layers=h=>[Buffer.from(h.config.columns),quantize(h)]
 const packed=Buffer.concat([raw,Buffer.from(extra),...layers(main),...bass?layers(bass):[]])
 assert.equal(sha(packed.subarray(0,prefix)),spec.candidate.digest)
 const wire={data:packed.toString('base64'),digest:sha(packed)}
 const text=JSON.stringify(wire)+'\n'
 const bytes=Buffer.byteLength(text)
 assert.equal(bytes,88+4*Math.ceil(packed.length/3))
 assert(bytes<=10000)
 assert.equal(load(wire).bytes,packed.length)
 assert.deepEqual(load(wire).cuts,load(JSON.parse(text)).cuts)
 return {wire,bytes,digest:sha(text),binary:packed.length}
}
export function draft(root,folder,choice){
 const {banks,decision,point}=choice
 const names=banks.map(k=>k.split('/')[0])
 const path=k=>join(folder,k+'-head.json')
 const [bass,main]=names.map(k=>unseal(path(k)))
 const use=point[0][1]!==0||point[0][3]!==0
 if(!use)assert.equal(decision[0],0)
 const out=make(main,use?bass:null,point,choice.timing,choice.upperOnly&&use)
 return {choice,sources:names.map(k=>sha(file(path(k)))),...out}
}
if(import.meta.main){
 const [root,folder,name,key]=process.argv.slice(2)
 const fileName=join(root,name+'.json'),v=unseal(fileName)
 const rows=Object.fromEntries(Object.entries(v.chosen).map(([k,x])=>[k,draft(root,folder,x)]))
 for(const [k,r] of Object.entries(rows))console.log(k,r.binary,r.bytes,r.digest)
 seal(join(root,key+'.json'),{choice:sha(file(fileName)),script:code('wire6.mjs'),rows})
}
