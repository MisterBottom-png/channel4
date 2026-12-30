/** Prediction-only, no label files. A separate worker receives just the
 * candidate weights, controls and each mixed 48 kHz mono buffer. Creation
 * of new tags from the point process is repeated separately after sealing.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {seal,sha,unseal} from '../inputs.mjs'
import {collectInput} from '../../../../src/music/tiles.ts'
import {players} from './replay.ts'
import {pack} from '../percussion/forecast.mjs'

const fresh=['strings-fresh','stress-fresh']
const historical=['first-reserve','broad-reserve','noise-reserve','hidden']
if(!isMainThread){
 const p=players(workerData)
 parentPort.on('message',x=>{
   const {pcm,air}=collectInput(x)
   const {duration,total,rows,trace}=p.test(pcm,air,true)
   const outcome=Object.fromEntries(rows.map(({id,events})=>[id,pack(events)]))
   parentPort.postMessage({duration,total,outcome,trace},[trace.buffer])
 })
}else if(import.meta.main)await main()

async function* bank(prior){
 const src=join(prior,'..','heldBank','input.json')
 const previous=unseal(src)
 assert.equal(previous.rows.length,540)
 const sample=Buffer.alloc(previous.frames*1920*4)
 let i=0,pos=0
 for await(const chunk of process.stdin){
   for(let q=0;q<chunk.length;){
      const size=Math.min(sample.length-pos,chunk.length-q)
      chunk.copy(sample,pos,q,q+size)
      q+=size;pos+=size
      if(pos!==sample.length)continue
      pos=0
      const digest=sha(sample)
      assert.equal(digest,previous.rows[i].pcm)
      yield {x:Float32Array.from(new Float32Array(sample.buffer,sample.byteOffset,sample.length/4)),digest}
      i++
   }
 }
 assert.equal(pos,0)
 assert.equal(i,540)
}
async function* frames(group){
 for(let i=0;i<group.length;i++){
    const {x,reference}=group.get(i)
    yield {x,digest:sha(x),reference}
 }
}
async function main(){
 const [root,prior,output,...sets]=process.argv.slice(2)
 assert(sets.length>0&&sets.every(x=>historical.includes(x)||fresh.includes(x)||x==='diagnostic'))
 if(sets.includes('diagnostic'))assert.deepEqual(sets,['diagnostic'])
 const {held}=await import('./nomination.mjs')
 const {reader}=await import('./sample.mjs')
 const {data,lock,runners}=held()
 const worker=new Worker(new URL(import.meta.url),{workerData:data})
 const panels={}
 try{
   for(const set of sets){
     const rows=[],raw=[]
     const diagnostic=set==='diagnostic'
     const group=diagnostic?null:reader(root,prior,set,true)
     const source=group?.digests??{reference:sha(file(join(prior,'..','heldBank','input.json')))}
     const length=group?.length??540
     let offset=0
     for await(const {x,digest,reference} of diagnostic?bank(prior):frames(group)){
        assert(x instanceof Float32Array&&x.byteOffset===0&&x.byteLength===x.buffer.byteLength)
        const receive=once(worker,'message')
        worker.postMessage(x,[x.buffer])
        const [{duration,total:n,outcome,trace}]=await receive
        assert.equal(trace.length,10*n)
        if(reference){
           assert.equal(n,reference.n)
           assert.equal(duration,reference.duration??reference.seconds)
        }
        raw.push(Buffer.from(trace.buffer))
        rows.push({n,offset,digest,duration,outcome})
        offset+=n
        if(rows.length%100===0)console.log(set,rows.length,length,offset)
     }
     assert.equal(rows.length,length)
     const values=Buffer.concat(raw)
     assert.equal(values.length,20*offset)
     save(output+'.'+set+'.u16',values,{flag:'wx',mode:0o600})
     panels[set]={source,rows,count:offset,trace:sha(values)}
     console.log(set,length,offset,'proposals')
   }
 }finally{await worker.terminate()}
 assert.equal(held().lock,lock)
 seal(output,{lock,panels,cuts:runners.cuts})
}
