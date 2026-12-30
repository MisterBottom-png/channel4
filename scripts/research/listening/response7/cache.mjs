/** Evaluation-only memoization. Never cache PCM or use marks from a
 * different recording. The runtime adapter always works from raw PCM. */
import {strict as assert} from 'node:assert'
import {existsSync,readFileSync as file,mkdirSync,writeFileSync as put} from 'node:fs'
import {join} from 'node:path'
import {deflateRawSync,inflateRawSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {sha,seal} from '../inputs.mjs'
import {collectInput} from '../../../../src/music/tiles.ts'
import {analyse,fingerprint,revise,t6,kinds} from './signal.mjs'
import {sourceBank,design,scene} from './scenes.mjs'
const columns=[0,2,3,6,12,14,15,18,24,30,32,33]
const hash=parts=>{const h=createHash('sha256');for(const t of parts)h.update(t);return h.digest('hex')}
const binary=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)
const events=q=>sha(JSON.stringify(q))
export function compress(a){
 const m=a.signal.frames.length
 const flat=new Float32Array(m*columns.length)
 let j=0
 for(const x of a.inputs)for(const k of columns)flat[j++]=x.values[k]
 const {scores,frames}=a.signal
 const body=Buffer.concat([binary(scores),binary(frames),binary(flat)])
 return {data:deflateRawSync(body,{level:1}),n:m,check:sha(body),events:events(a.hits)}
}
export function recover(x,r){
 const {pcm}=collectInput(x)
 const body=inflateRawSync(r.data)
 assert.equal(sha(body),r.check)
 const v=body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)
 const scores=new Float64Array(v,0,3*r.n)
 const frames=new Int32Array(v,24*r.n,r.n)
 const packed=new Float32Array(v,28*r.n)
 const inputs=[]
 let pos=0
 for(const frame of frames){
    const values=new Float32Array(36)
    for(const k of columns)values[k]=packed[pos++]
    inputs.push({frame,values})
 }
 assert.equal(pos,packed.length)
 const accepted=new Uint8Array(3*r.n)
 const signal={pcm,left:x,right:x,frames,scores,cuts:[...t6.cuts],accepted}
 const base={signal,inputs,duration:pcm.length/12000}
 const hits=revise(base,[])
 assert.equal(events(hits),r.events)
 let i=0
 for(const t of hits){
    while(frames[i]/200<t.peak)i++
    assert.equal(frames[i]/200,t.peak)
    accepted[3*i+kinds.indexOf(t.kind)]=1
 }
 return {...base,hits}
}
const preamble=Buffer.from('T7a1')
export function encode(b,files){
 let offset=0
 const list=files.map(({data,...t})=>{
   const begin=offset
   offset+=data.length
   return {...t,begin,end:offset}
 })
 const header=Buffer.from(JSON.stringify({...b,fingerprint,list}))
 const base=Buffer.alloc(8)
 preamble.copy(base)
 base.writeUInt32LE(header.length,4)
 const spans=[base,header,...files.map(z=>z.data)]
 return Buffer.concat([Buffer.from(hash(spans),'hex'),...spans])
}
export function openPacket(source){
 const data=file(source)
 assert.equal(data.subarray(0,32).toString('hex'),sha(data.subarray(32)))
 assert.deepEqual(data.subarray(32,36),preamble)
 const head=data.readUInt32LE(36)+40
 const {list,...b}=JSON.parse(data.subarray(40,head))
 assert.equal(b.fingerprint,fingerprint)
 return {b,files:list.map(m=>({...m,data:data.subarray(m.begin+head,m.end+head)}))}
}
export const cachePath=(base,d)=>join(base,'proposals',d.fold+'-'+d.id+'.bin')
export function make(base,sounds,d){
 assert(d.fold==='train'||d.fold==='validation')
 const dest=cachePath(base,d)
 if(existsSync(dest)){
    const {b,files}=openPacket(dest)
    assert.deepEqual(b.d,d)
    assert.equal(files.length,8)
    return b.row
 }
 const q=scene(sounds,d)
 const files=[]
 let proposals=0,labels=0,hits=0
 const started=performance.now()
 for(let mask=0;mask<8;mask++){
    const {x,truth}=q.render(mask)
    const a=analyse(x)
    const serialized=compress(a)
    const example=recover(x,serialized)
    assert.deepEqual(example.signal.accepted,a.signal.accepted)
    assert.deepEqual(example.signal.scores,a.signal.scores)
    assert.deepEqual(example.hits,a.hits)
    files.push({mask,digest:sha(x),...serialized})
    proposals+=a.inputs.length;labels+=truth.length;hits+=a.hits.length
 }
 const row={seconds:8*q.duration,proposals,hits,labels}
 const bytes=encode({d,row},files)
 put(dest,bytes,{flag:'wx',mode:0o600})
 console.log(d.fold,d.id,proposals,hits,labels,Math.round(performance.now()-started),bytes.length)
 return row
}
export function* packet(base,sounds,d){
 assert(d.fold==='train'||d.fold==='validation')
 const s=scene(sounds,d)
 const {b,files}=openPacket(cachePath(base,d))
 assert.deepEqual(b.d,d)
 assert.equal(files.length,8)
 for(const [mask,o] of files.entries()){
   assert.equal(mask,o.mask)
   const {x,truth}=s.render(mask)
   assert.equal(sha(x),o.digest)
   yield {d,mask,truth,targets:s.targets,actors:s.actors,centre:s.centre,a:recover(x,o)}
 }
}
if(import.meta.main){
 const [lab,out,fold,begin,end]=process.argv.slice(2)
 assert(fold==='train'||fold==='validation')
 mkdirSync(join(out,'proposals'),{recursive:true})
 const sounds=sourceBank(lab,fold),rows=[]
 for(let id=Number(begin);id<Number(end);id++)rows.push(make(out,sounds,design(fold,id)))
 const sums=Object.fromEntries(['seconds','proposals','hits','labels'].map(k=>[k,rows.reduce((s,t)=>s+t[k],0)]))
 const name=fold+'-'+begin+'-'+end
 console.log(name,sums)
 seal(join(out,name+'.json'),{name,fingerprint,sums,rows})
}
