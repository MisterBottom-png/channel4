/** Read only the original development mixture generators. T7 receives
 * the audio buffer alone. Load the published models at frozen settings. */
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {sha,unseal,moduleAt} from '../inputs.mjs'
import {originals} from '../response7/development.mjs'
import {paths} from '../triple/feed.mjs'
import {pack} from '../percussion/forecast.mjs'

export const panels=['stress-dev','wire-dev','contrast-dev','add-dev','kit-dev']
export const freeze='e136516c6d94cbd7a5c52e0e1d07b55fd2b9cc92cc793a01775cf5cce6ecd95e'
export async function decoder(dir,arm){
 const home=resolve(dir,'snare'),data=file(join(home,'frozen.json'))
 assert.equal(sha(data),freeze)
 const {code,models}=JSON.parse(data)
 for(const [name,sum] of Object.entries(code))assert.equal(sha(file(join(home,name))),sum,name)
 const spec=models[arm]
 const b=file(join(home,spec.file))
 assert.equal(sha(b),spec.sha256)
 assert.equal(b.length,spec.bytes)
 const {load}=await moduleAt(dir,spec.strict?'strict/detector.ts':'detector.ts')
 const d=load(new Uint8Array(b))
 assert.deepEqual([...d.cuts],spec.cuts)
 return {d,hash:spec.sha256}
}
export function* audio(root,key){
 assert(panels.includes(key))
 const meta=unseal(paths(root,'',key).path+'.json')
 assert.equal(meta.fold,'validation')
 let i=0
 for(const {x,seed} of originals(root,key,meta)){
   const row=meta.rows[i]
   assert.equal(seed,row.seed)
   assert.equal(sha(x),row.digest)
   yield {i:i++,x}
 }
 assert.equal(i,meta.rows.length)
}
if(import.meta.main){
 const [root,dir,out,arm,...sets]=process.argv.slice(2)
 const {d,hash}=await decoder(dir,arm)
 for(const key of sets){
  const at=performance.now(),calls=[]
  for(const {i,x} of audio(root,key)){
   const v=pack(d.detect(x))
   assert(v.every(([k,t])=>k>=0&&k<=2&&Number.isFinite(t)))
   calls.push(v)
   if((i+1)%120===0)console.log(arm,key,i+1)
  }
  save(join(out,arm+'-'+key+'.json'),JSON.stringify({arm,key,freeze,hash,calls})+'\n',{flag:'wx'})
  console.log('verified',arm,key,calls.length,Math.round(performance.now()-at))
 }
}
