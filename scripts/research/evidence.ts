/** Benchmark-only substitute for the neural front end. Load released
 * frame logits from an independent checkpoint. No annotation input. */
import { frameCount } from '../../src/music/beat-model.ts'

export async function cacheEntry(){ return undefined }
export async function infer(audio:AudioBuffer){
  const files=(document.querySelector('#posterior') as HTMLInputElement).files!
  const packed=new Float32Array(await files[0].arrayBuffer())
  const {length}=frameCount(audio.length)
  if(packed.length!==2*length||packed.some(x=>!Number.isFinite(x)))throw Error('Invalid 50 Hz posterior')
  Object.assign(window,{loadedEvidence:true})
  return {beat:packed.slice(0,length),bar:packed.slice(length)}
}
