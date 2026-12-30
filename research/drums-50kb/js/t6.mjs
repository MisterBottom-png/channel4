/** Run the unchanged T6 detector (scripts/research/listening/triple/candidate.json)
 * on 48 kHz audio and hand back its hits, its three scores per proposal and the
 * 361 input features (quiet/fields.ts) per proposal. Nothing here changes T6. */
import {readFileSync} from 'node:fs'
import {collectInput} from '../../../src/music/tiles.ts'
import {fields,FIELDS} from '../../../scripts/research/listening/quiet/fields.ts'
import {patches} from '../../../scripts/research/listening/ghost/patch.ts'
import {lowPitch} from '../../../scripts/research/listening/triple/low-pitch.ts'
import {load} from '../../../scripts/research/listening/triple/correction.ts'

const file=new URL('../../../scripts/research/listening/triple/candidate.json',import.meta.url)
export const t6=load(JSON.parse(readFileSync(file,'utf8')))
export const NAME={impact:'kick',strike:'snare',tick:'cymbal'}
export {FIELDS}

/** left, right: Float32Array at 48 kHz (pass the same array twice for mono). */
export function runT6(left,right=left){
   const {pcm,air}=collectInput(left,right)
   const list=fields(pcm,12000,air)
   const probs=new Float32Array(3*list.length)
   let j=0
   const found=t6.infer(list,pcm.length/12000,()=>patches(left,right),
      p=>{probs[j]=p[0];probs[j+1]=p[1];probs[j+2]=p[2];j+=3},t6.pitchBank?lowPitch(pcm):undefined)
   const hits={kick:[],snare:[],cymbal:[]}
   for(const h of found)hits[NAME[h.kind]].push(h.peak)
   const frames=Int32Array.from(list,v=>v.frame)
   const x=new Float32Array(list.length*FIELDS)
   list.forEach((v,i)=>x.set(v.values,i*FIELDS))
   return {hits,frames,probs,x,cuts:Array.from(t6.cuts),duration:left.length/48000}
}
