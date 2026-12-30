/** Blinded local decoder workbench. There are deliberately no annotations
 * or file names in this module. Retains only temporary acoustic observations
 * for developer-selected direct comparisons of multiple timing decoders. */
import { decodeAudio } from '../../../src/music/mp3.ts'
import { collectInput } from '../../../src/music/tiles.ts'
import { features } from '../../../src/music/features.ts'
import { pulses } from '../../../src/music/pulse.ts'
import { instantiate,merge,sliceAudio,frameCount,windows } from '../../../src/music/beat-model.ts'
import { mono12k,mono48k } from '../../../src/music/input.ts'

let net:ReturnType<typeof instantiate>
async function collect(revised:boolean){
 const [file,...assets]=document.querySelector('input')!.files!
 if(!net){
  const [wasm,a,b,filter]=await Promise.all(assets.map(x=>x.arrayBuffer()))
  net=instantiate({wasm,weights:await new Blob([a,b]).arrayBuffer(),filter})
 }
 const audio=await decodeAudio(await file.arrayBuffer())
 const a=audio.getChannelData(0),b=audio.getChannelData(audio.numberOfChannels-1)
 const {pcm,guide}=revised?collectInput(a,b,true):{pcm:mono12k(a,b),guide:mono48k(a,b)}
 const f=features(pcm,12000)
 const {length}=frameCount(guide!.length)
 const e=merge(length,windows(length).map(t=>net(sliceAudio(guide!,t))))
 return JSON.stringify({f,p:pulses(f),e},(_,x)=>{
   if(!ArrayBuffer.isView(x))return x
   if(!(x instanceof Float32Array))throw Error('Unsupported representation')
   return {f32:new Uint8Array(x.buffer,x.byteOffset,x.byteLength).toBase64()}
 })
}
Object.assign(window,{collect})
