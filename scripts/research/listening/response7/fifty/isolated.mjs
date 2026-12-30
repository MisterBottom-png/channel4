/** Score one audio buffer with the frozen file. No reference annotations,
 * panel identifiers or neighboring mixtures are inputs. Runs on a separate
 * worker for sealed transfers and is also usable for development checks. */
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {strict as assert} from 'node:assert'
import {current,release} from './transfer.ts'

if(!isMainThread&&parentPort&&workerData?.task==='isolated'){
   const model=workerData.model
   release(model)
   const ks=['impact','strike','tick']
   const pack=list=>list.map(x=>[ks.indexOf(x.kind),x.peak])
   parentPort.on('message',([left,right])=>{
      const r=current(model,left,right)
      assert(!r.fallback)
      const {wall,prepare,proposals,decode,post,retained,networkMs,waveMs}=r
      parentPort.postMessage({n:r.frames.length,duration:r.duration,base:pack(r.base),observed:pack(r.hits),
          cost:{wall,prepare,proposals,decode,post,retained,networkMs,waveMs}})
   })
   parentPort.postMessage('ready')
}
export async function isolate(model,fn){
   const worker=new Worker(new URL(import.meta.url),{workerData:{task:'isolated',model}})
   try{
      assert.deepEqual(await once(worker,'message'),['ready'])
      const score=async(left,right=left)=>{
         assert(left instanceof Float32Array&&left.length>0&&right instanceof Float32Array&&right.length===left.length)
         const next=once(worker,'message')
         // Clone rather than detaching a shared buffer owned by a renderer.
         worker.postMessage([left,right])
         const [row]=await next
         return row
      }
      return await fn(score)
   }finally{await worker.terminate()}
}
