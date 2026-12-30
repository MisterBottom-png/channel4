import manifest from '../../engine/guide-3.4.json' with {type:'json'}
import { authentic } from './integrity.ts'
import { frameCount, type Evidence } from './beat-model.ts'

/** Only a packaged song can ask for precomputed evidence. The entire
 * blob, input sources and model are pinned together by verify-engine.
 * Never fingerprint a user file to look for a possible match. */
export async function cacheEntry(bytes:ArrayBuffer){
  for(const entry of manifest.entries)if(entry.bytes===bytes.byteLength&&await authentic(bytes,entry.sha256))return entry
}
export type Entry=Awaited<ReturnType<typeof cacheEntry>>
export async function readCache(entry:NonNullable<Entry>,frames:number,blob:ArrayBuffer):Promise<Evidence>{
  const {index,length}=entry
  if(!manifest.entries.includes(entry)||entry.frames!==frames||length!==frameCount(frames).length||
    !await authentic(blob,manifest.sources['engine/library.bin']))throw Error('Local evidence mismatch')
  const data=new Float32Array(blob)
  return {beat:data.slice(index,index+length),bar:data.slice(index+length,index+length*2)}
}
