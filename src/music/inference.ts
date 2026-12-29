import BeatWorker from '../beat.worker?worker&inline'
import kernelURL from '../../engine/beat.wasm?url'
import filterURL from '../../engine/filter.bin?url'
import firstURL from '../../engine/small0-a.bin?url'
import secondURL from '../../engine/small0-b.bin?url'
import libraryURL from '../../engine/library.bin?url'
import manifest from '../../engine/library.json'
import { frameCount, merge, sliceAudio, windows, type Evidence, type ModelFiles } from './beat-model.ts'
import { mono48k } from './input.ts'

export type Progress=(status:string)=>void
async function binary(url:string,signal:AbortSignal){
  // URLs are static build assets. The selected recording never enters fetch.
  const response=await fetch(url,{signal})
  if(!response.ok)throw new Error('Missing local analysis asset')
  return response.arrayBuffer()
}
/** Verify the shipped cache against the compressed bytes before decoding,
 * which detaches the original ArrayBuffer. Uploads always run live inference. */
export async function cacheEntry(bytes:ArrayBuffer) {
  const match=manifest.entries.find(e=>e.bytes===bytes.byteLength)
  if(!match)return
  if(!globalThis.crypto?.subtle)return match // bundled tracks on an HTTP development host
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
  if(hex===match.sha256)return match
}
type Entry=Awaited<ReturnType<typeof cacheEntry>>

async function workerPool(pcm:Float32Array,files:ModelFiles,signal:AbortSignal,progress?:Progress){
  const {length}=frameCount(pcm.length)
  const offsets=windows(length)
  const workers:Worker[]=[]
  const parts:Evidence[]=[]
  // A SIMD worker uses 43 MB of scratch. Bound parallelism on small devices
  // and transfer only the PCM slice currently under analysis.
  const ram=(navigator as Navigator&{deviceMemory?:number}).deviceMemory
  const mobile=/iPhone|iPad|Android/i.test(navigator.userAgent)||navigator.maxTouchPoints>1
  const limit=ram&&ram<=2?1:mobile||ram&&ram<=4?2:3
  const count=Math.max(1,Math.min(limit,offsets.length,(navigator.hardwareConcurrency||2)-1))
  let next=0,complete=0
  try {
    return await new Promise<Evidence>((resolve,reject)=>{
      function stop(){reject(signal.reason)}
      signal.addEventListener('abort',stop,{once:true})
      const finish=()=>signal.removeEventListener('abort',stop)
      const fail=()=>{finish();reject(new Error('Beat inference unavailable'))}
      for(let j=0;j<count;j++){
        const worker=new BeatWorker()
        workers.push(worker)
        let task=-1
        function feed(){
          const first=task===-1
          task=next++
          const slice=sliceAudio(pcm,offsets[task])
          worker.postMessage({slice,files:first?files:undefined},[slice.signal.buffer])
        }
        worker.onerror=event=>{event.preventDefault();fail()}
        worker.onmessageerror=fail
        worker.onmessage=({data})=>{
          if(data.error){fail();return}
          parts[task]=data
          complete++
          progress?.(complete===offsets.length?'Shaping waves…':'Reading rhythm · '+complete+' / '+offsets.length)
          if(complete===offsets.length){finish();resolve(merge(length,parts))}
          else if(next<offsets.length)feed()
        }
        feed()
      }
    })
  }finally{
    for(const worker of workers)worker.terminate()
  }
}
export async function infer(audio:AudioBuffer,signal:AbortSignal,entry:Entry,progress?:Progress){
  if(entry&&entry.length===frameCount(audio.length).length){
    try{
      const data=new Float32Array(await binary(libraryURL,signal))
      const {index,length}=entry
      if(data.length>=index+2*length)return {beat:data.slice(index,index+length),bar:data.slice(index+length,index+length*2)}
    }catch{signal.throwIfAborted()}
  }
  if(audio.duration<2.8||typeof WebAssembly==='undefined'||typeof Worker==='undefined')return
  try{
    progress?.('Reading rhythm…')
    const [wasm,first,second,filter]=await Promise.all([kernelURL,firstURL,secondURL,filterURL].map(url=>binary(url,signal)))
    signal.throwIfAborted()
    // Both halves belong to one FP16 checkpoint. Each immutable asset
    // stays small enough for a direct upload through the Pages connector.
    const packed=new Uint8Array(first.byteLength+second.byteLength)
    packed.set(new Uint8Array(first))
    packed.set(new Uint8Array(second),first.byteLength)
    const pcm=mono48k(audio.getChannelData(0),audio.getChannelData(audio.numberOfChannels-1))
    return await workerPool(pcm,{wasm,weights:packed.buffer,filter},signal,progress)
  }catch{
    signal.throwIfAborted()
    // WebAssembly SIMD or a worker may be unavailable on this device.
    // The full-length mathematical analysis remains available.
    progress?.('Analyzing frequencies…')
    return
  }
}
