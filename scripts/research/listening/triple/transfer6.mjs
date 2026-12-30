/** Registered out-of-sample observations. The worker sees only model
 * parameters and the current PCM. Each new kit group is rendered once.
 * Store private traces before attaching any references in a later step. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save,existsSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {seal,sha,unseal} from '../inputs.mjs'
import {fresh,historical,reader} from '../ghost/replicas.mjs'
import {fixed} from './lock6.mjs'
import {mixtures} from './mixtures.mjs'
import {compare} from './paired6.mjs'
export const novel='kit-reserve'
export const panels=['diagnostic',...historical,...fresh,novel]

if(!isMainThread){
 const player=compare(workerData)
 parentPort.on('message',x=>{
   assert(x instanceof Float32Array)
   const result=player.detect(x)
   parentPort.postMessage(result,[result.trace.buffer])
 })
}

async function* diagnostic(input){
 const buf=Buffer.alloc(input.frames*1920*4)
 let i=0,pos=0
 for await(const chunk of process.stdin){
    for(let p=0;p<chunk.length;){
       const n=Math.min(buf.length-pos,chunk.length-p)
       chunk.copy(buf,pos,p,p+n);pos+=n;p+=n
       if(pos===buf.length){
          pos=0
          assert.equal(sha(buf),input.rows[i++].pcm)
          yield {x:Float32Array.from(new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4))}
       }
    }
 }
 assert.equal(pos,0)
 assert.equal(i,540)
}
function group(root,key){
 const prior=join(root,'..','percussion'),quiet=join(root,'..','quiet')
 if(key==='diagnostic'){
    const path=join(root,'..','heldBank','input.json'),input=unseal(path)
    assert.equal(input.rows.length,540)
    return {source:{reference:sha(file(path))},n:540,cases:diagnostic(input)}
 }
 if(key===novel){
    const sample=mixtures(root,key,true)
    assert.equal(sample.n,384)
    return {source:sample.source,n:8*sample.n,cases:sample.cases()}
 }
 const item=reader(quiet,prior,key,true)
 function* run(){for(let i=0;i<item.length;i++)yield item.get(i)}
 return {source:item.digests,n:item.length,cases:run()}
}
export const forecast=(root,key)=>join(root,'transfer-'+key+'.json')
async function main(root,cache,...sets){
 assert(sets.length&&sets.every(x=>panels.includes(x)))
 assert.equal(new Set(sets).size,sets.length)
 if(sets.includes('diagnostic'))assert.deepEqual(sets,['diagnostic'])
 const {data,lock,spec}=fixed(root)
 const worker=new Worker(new URL(import.meta.url),{workerData:data})
 try{
    for(const key of sets){
       const output=forecast(root,key)
       // No refresh or alternate threshold on a panel already sealed.
       assert(!existsSync(output)&&!existsSync(output+'.begin'))
       save(output+'.begin',lock+'\n',{flag:'wx',mode:0o600})
       const rows=[],raw=[],blind=[]
       const {n,source,cases}=group(root,key)
       let count=0
       for await(const {x,tag,reference} of cases){
          const digest=sha(x)
          assert(x instanceof Float32Array&&x.byteOffset===0&&x.byteLength===x.buffer.byteLength)
          const next=once(worker,'message')
          worker.postMessage(x,[x.buffer])
          const [p]=await next
          assert.equal(p.trace.length,10*p.n)
          if(reference){
             assert.equal(p.n,reference.n)
             assert.equal(p.duration,reference.duration??reference.seconds)
          }
          if(key===novel||fresh.includes(key))blind.push(tag)
          rows.push({offset:count,n:p.n,duration:p.duration,digest,outcome:p.outcome})
          raw.push(Buffer.from(p.trace.buffer))
          count+=p.n
          if(rows.length%200===0)console.log(key,rows.length,n,count)
       }
       assert.equal(rows.length,n)
       const block=Buffer.concat(raw)
       assert.equal(block.length,80*count)
       const traceName='transfer-'+key+'.f64'
       save(join(cache,traceName),block,{flag:'wx',mode:0o600})
       assert.equal(fixed().lock,lock)
       seal(output,{key,lock,count,cuts:spec.cuts,source,trace:sha(block),traceName,rows})
       if(blind.length){
          assert.equal(blind.length,n)
          seal(output+'.targets',{lock,source:sha(file(output)),rows:blind})
       }
       console.log(key,'sealed',n,count,sha(file(output)))
    }
 }finally{await worker.terminate()}
}
if(isMainThread&&import.meta.main)await main(...process.argv.slice(2))
