import BeatWorker from '../beat.worker?worker&inline'
import kernelURL from '../../engine/beat.wasm?url'
import filterURL from '../../engine/filter.bin?url'
import firstURL from '../../engine/small0-a.bin?url'
import secondURL from '../../engine/small0-b.bin?url'
import libraryURL from '../../engine/library.bin?url'
import manifest from '../../engine/library.json'
import { frameCount, merge, sliceAudio, windows, type Evidence, type ModelFiles } from './beat-model.ts'
import { authentic } from './integrity.ts'
import { readCache, type Entry } from './cache.ts'
import { cooperate } from './pass.ts'
import { inputTiles } from './tiles.ts'
export { cacheEntry } from './cache.ts'

export type Progress=(status:string,fraction?:number)=>void
export type RunCost={workers:number;init:number[];prediction:number[];path:'cache'|'live'|'acoustic';recovered:boolean}
let sequence=0
async function binary(url:string,signal:AbortSignal,hash?:string){
  const response=await fetch(url,{signal,credentials:'omit'})
  if(!response.ok)throw new Error('Missing local analysis asset')
  const bytes=await response.arrayBuffer()
  if(hash&&!await authentic(bytes,hash))throw Error('Local asset failed integrity check')
  signal.throwIfAborted()
  return bytes
}

async function workerPool(pcm:Float32Array,files:ModelFiles,signal:AbortSignal,progress?:Progress,cost?:RunCost){
  const id=++sequence
  const {length}=frameCount(pcm.length)
  const offsets=windows(length)
  const workers:Worker[]=[]
  const parts:Evidence[]=[]
  // Approximately 43 MB of scratch plus a model and one 30 s PCM
  // window per worker. Leave room for stereo playback and rendering.
  const ram=(navigator as Navigator&{deviceMemory?:number}).deviceMemory
  const mobile=/iPhone|iPad|Android/i.test(navigator.userAgent)||navigator.maxTouchPoints>1
  const seconds=pcm.length/48000
  const limit=ram&&ram<=2||seconds>600?1:mobile||ram&&ram<=4||seconds>350?2:3
  const count=Math.max(1,Math.min(limit,offsets.length,(navigator.hardwareConcurrency||2)-1))
  let next=0,complete=0
  let stop=()=>{}
  if(cost)cost.workers=count
  try {
    return await new Promise<Evidence>((resolve,reject)=>{
      stop=()=>reject(signal.reason)
      signal.throwIfAborted()
      signal.addEventListener('abort',stop,{once:true})
      const fail=()=>reject(new Error('Beat inference unavailable'))
      for(let j=0;j<count;j++){
        const worker=new BeatWorker()
        workers.push(worker)
        let task=-1
        function feed(){
          const first=task===-1
          task=next++
          const slice=sliceAudio(pcm,offsets[task])
          worker.postMessage({id,task,slice,files:first?files:undefined},[slice.signal.buffer])
        }
        worker.onerror=event=>{event.preventDefault();fail()}
        worker.onmessageerror=fail
        worker.onmessage=({data})=>{
          if(signal.aborted||data?.id!==id||data.task!==task)return
          if(data.error||!data.beat||!data.bar){fail();return}
          try{
            parts[task]={beat:data.beat,bar:data.bar}
            if(cost){
              cost.init[j]=(cost.init[j]||0)+data.init
              cost.prediction[task]=data.inference
            }
            complete++
            progress?.('Finding the rhythm…',.23+.46*complete/offsets.length)
            if(complete===offsets.length)resolve(merge(length,parts))
            else if(next<offsets.length)feed()
          }catch{fail()}
        }
        feed()
      }
    })
  }finally{
    signal.removeEventListener('abort',stop)
    for(const worker of workers){
      worker.onmessage=worker.onerror=worker.onmessageerror=null
      worker.terminate()
    }
  }
}

export async function infer(audio:AudioBuffer,signal:AbortSignal,entry:Entry,progress?:Progress,
  guide?:()=>Promise<Float32Array>,cost?:RunCost):Promise<Evidence|undefined>{
  signal.throwIfAborted()
  if(entry&&entry.length===frameCount(audio.length).length){
    try{
      const data=await readCache(entry,audio.length,await binary(libraryURL,signal))
      signal.throwIfAborted()
      if(cost)cost.path='cache'
      return data
    }catch{
      signal.throwIfAborted()
      if(cost)cost.recovered=true
      progress?.('Reading this song again…',.17)
    }
  }
  if(audio.duration<2.8||typeof WebAssembly==='undefined'||typeof Worker==='undefined')return
  const batch=new AbortController()
  const cancel=()=>batch.abort()
  signal.addEventListener('abort',cancel,{once:true})
  try{
    const assets=manifest.engine
    const [wasm,first,second,filter]=await Promise.all([
      binary(kernelURL,batch.signal,assets['engine/beat.wasm']),
      binary(firstURL,batch.signal,assets['engine/small0-a.bin']),
      binary(secondURL,batch.signal,assets['engine/small0-b.bin']),
      binary(filterURL,batch.signal,assets['engine/filter.bin'])])
    signal.throwIfAborted()
    const packed=new Uint8Array(first.byteLength+second.byteLength)
    packed.set(new Uint8Array(first))
    packed.set(new Uint8Array(second),first.byteLength)
    const pcm=guide?await guide():(await cooperate(inputTiles(audio.getChannelData(0),
      audio.getChannelData(audio.numberOfChannels-1),true),signal)).guide!
    if(pcm.length!==audio.length)throw Error('Incomplete input')
    signal.throwIfAborted()
    progress?.('Finding the rhythm…',.23)
    const evidence=await workerPool(pcm,{wasm,weights:packed.buffer,filter},signal,progress,cost)
    if(cost)cost.path='live'
    return evidence
  }catch{
    signal.throwIfAborted()
    progress?.('Using the acoustic scan…',.69)
  }finally{
    signal.removeEventListener('abort',cancel)
    batch.abort()
  }
}
