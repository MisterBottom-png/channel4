/** Research branch. Coefficient decode is the only Node-specific part
 * of the predictor. Classification uses exactly the standard game path. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {sha,unseal} from '../inputs.mjs'
import {predictors} from '../nuisance-models.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {SHAPE} from '../../../../src/music/hit-shape.ts'

export function parameters(net){
 const {inputs,precision,hidden:h}=net
 const m=inputs.length
 assert.ok(inputs.every((i,j)=>Number.isInteger(i)&&i>=0&&i<SHAPE&&(!j||i>inputs[j-1])))
 assert.ok(m>0&&Number.isInteger(h)&&h>0&&h<=256)
 const raw=Buffer.from(net.coefficients,'base64')
 assert.equal(sha(raw),net.digest)
 assert.equal(raw.length,net.bytes)
 const w=new Float64Array((m+1)*h+(h+1)*3)
 if(precision==='i8'){
   let offset=0,i=0
   for(const [a,b] of [[m,h],[h,3]]){
     const u=offset+a*b
     for(let j=0;j<a*b;j++)w[i++]=raw.readInt8(offset+j)*raw.readFloatLE(u+4*(j%b))
     for(let j=0;j<b;j++)w[i++]=raw.readFloatLE(u+4*(b+j))
     offset=u+8*b
   }
   assert.equal(i,w.length)
   assert.equal(offset,raw.length)
 }else{
   assert.ok(precision==='f16'||precision==='f32')
   const Type=precision==='f16'?Float16Array:Float32Array
   const z=new Type(new Uint8Array(raw).buffer)
   assert.equal(z.length,w.length)
   w.set(z)
 }
 assert.ok(w.every(Number.isFinite))
 return w
}
export function attach({head,curve}){
 const w=parameters(head)
 const {inputs,hidden:h}=head
 assert.ok(curve.length===3&&curve.every(([a,b])=>Number.isFinite(a)&&a>0&&Number.isFinite(b)))
 const m=inputs.length,at=m*h,o=at+h
 const buf=new Float64Array(h)
 return x=>{
    for(let i=0;i<h;i++)buf[i]=w[at+i]
    for(let j=0;j<m;j++){
       const v=x[inputs[j]]
       for(let i=0;i<h;i++)buf[i]+=v*w[j*h+i]
    }
    for(let i=0;i<h;i++)buf[i]=Math.tanh(buf[i])
    const out=[0,0,0]
    for(let k=0;k<3;k++){
       let s=w[o+h*3+k]
       for(let j=0;j<h;j++)s+=buf[j]*w[o+j*3+k]
       out[k]=1/(1+Math.exp(-(s*curve[k][0]+curve[k][1])))
    }
    return out
 }
}

export function prepare(root,path,{hold=false}={}){
 const hash=sha(file(path))
 const spec=unseal(path)
 if(hold){
   assert.equal(hash,sha(file(new URL('./DECISION.json',import.meta.url))))
   assert.ok(spec.primary&&spec.validation[spec.primary].development.passDev)
 }
 for(const [s,digest] of Object.entries(spec.script))assert.equal(sha(file(new URL('./'+s,import.meta.url))),digest)
 for(const [s,digest] of [['PROTOCOL.md',spec.protocol],['DEVELOPMENT.md',spec.rules],['banks.json',spec.bank]])assert.equal(sha(file(new URL('./'+s,import.meta.url))),digest)
 const legacy=fileURLToPath(new URL('../NOISE-CHOICE.json',import.meta.url))
 assert.equal(sha(file(legacy)),spec.legacy)
 const {methods,grid}=predictors(join(root,'..','noise-net.json'),join(root,'..','broad-net.json'),'engine/hits.json',unseal(legacy))
 const predictorsList=[]
 for(const [id,m] of Object.entries(spec.methods)){
    assert.ok(m.cuts.length===3&&m.cuts.every(t=>t>0&&t<1))
    if(m.baseline){
      assert.equal(m.baseline,id)
      assert.deepEqual(grid[id][0],m.cuts)
    }
    const predict=m.baseline?methods[m.baseline]:attach(m)
    const infer=(x,d,observe)=>classify(x,d,observe?v=>{
       const y=predict(v)
       observe(y)
       return y
    }:predict,m.cuts)
    predictorsList.push({id,predict,infer,cuts:m.cuts})
 }
 return {hash,spec,predictorsList}
}
