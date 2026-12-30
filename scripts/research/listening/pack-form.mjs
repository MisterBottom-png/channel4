import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {layout,unpackForm} from '../../../src/music/form-context.ts'
import {sha} from './inputs.mjs'
/** Prepare both the Float32 reference and the matching binary16 candidate.
 * No browser-specific APIs for conversion are required in production. */
export function pack(dir){
 const original=file(join(dir,'model.json'))
 const training=JSON.parse(file(join(dir,'training.json')))
 assert.equal(training.model,sha(original))
 const {layers,width,labels,selection:{threshold},stride,skip}=JSON.parse(original)
 assert.equal(skip,.83);assert.equal(stride,.25)
 const dims=layout(width,labels.length>0)
 const values=[]
 for(const [i,{n,m,w,d,weights,bias}] of layers.entries()){
  assert.deepEqual({n,m,w,d},dims[i])
  for(let o=0;o<m;o++)for(let f=0;f<w;f++)for(let j=0;j<n;j++)
   values.push(weights[(o*n+j)*w+f])
  values.push(...bias)
 }
 const ref=Float32Array.from(values),q=Float16Array.from(ref)
 const bytes=Buffer.alloc(q.byteLength)
 const raw=new Uint16Array(q.buffer)
 for(let i=0;i<raw.length;i++)bytes.writeUInt16LE(raw[i],2*i)
 const packed={version:1,width,threshold,labels,digest:sha(bytes),data:bytes.toString('base64')}
 const fp32=unpackForm(packed,ref),fp16=unpackForm(packed)
 let max=0
 for(let i=0;i<q.length;i++)max=Math.max(max,Math.abs(ref[i]-q[i]))
 return {packed,fp32,fp16,metadata:{bytes:bytes.length,parameters:q.length,max,training,fp16:packed.digest,threshold}}
}
if(import.meta.main){
 const [src,dest]=process.argv.slice(2)
 const {packed,metadata}=pack(src)
 save(dest,JSON.stringify(packed)+'\n',{flag:'wx'})
 console.log(metadata)
}
