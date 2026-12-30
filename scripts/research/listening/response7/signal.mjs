/** Single-pass adapter to the signed T6 path. Never expose labels, source
 * identifiers, or simultaneous variants to an experiment. */
import {strict as assert} from 'node:assert'
import {collectInput} from '../../../../src/music/tiles.ts'
import {classify} from '../../../../src/music/transients.ts'
import {patches} from '../ghost/patch.ts'
import {fields} from '../quiet/fields.ts'
import {load} from '../triple/correction.ts'
import {lowPitch} from '../triple/low-pitch.ts'
import {fixed} from '../triple/lock6.mjs'

const {spec,data}=fixed()
export const fingerprint=spec.digest
export const t6=load(data.wire)
export const kinds=['impact','strike','tick']
export function analyse(left,right=left){
   assert(left instanceof Float32Array && right instanceof Float32Array && left.length===right.length)
   const {pcm,air}=collectInput(left,right)
   const inputs=fields(pcm,12000,air)
   const frames=Int32Array.from(inputs,a=>a.frame)
   const scores=new Float64Array(3*frames.length)
   const accepted=new Uint8Array(scores.length)
   const duration=pcm.length/12000
   let j=0
   const hits=t6.infer(inputs,duration,()=>patches(left,right),v=>{scores.set(v,j);j+=3},t6.pitchBank?lowPitch(pcm):undefined)
   assert.equal(j,scores.length)
   const signal={pcm,left,right,frames,scores,cuts:[...t6.cuts],accepted}
   const position=new Map(Array.from(frames,(v,i)=>[v,i]))
   for(const hit of hits){
      const k=kinds.indexOf(hit.kind),i=position.get(Math.round(hit.peak*200))
      assert(i!==undefined && k>=0 && hit.peak===frames[i]/200)
      accepted[3*i+k]=1
   }
   const result={signal,hits,inputs,duration}
   assert.deepEqual(revise(result,[]),hits)
   return result
}
export function revise({signal,inputs,duration},changes=[],cuts=signal.cuts){
   const scores=signal.scores.slice()
   const used=new Set()
   for(const {i,k,score,reason} of changes){
      const u=i*3+k
      assert(Number.isInteger(i)&&i>=0&&i<inputs.length&&Number.isInteger(k)&&k>=0&&k<3)
      assert(!used.has(u),'duplicate change for a proposal and class')
      assert(Number.isFinite(score)&&score>=0&&score<=1&&typeof reason==='string'&&reason.length>0)
      used.add(u);scores[u]=score
   }
   let j=0
   const p=[0,0,0]
   return classify(inputs,duration,()=>{
      p[0]=scores[j++];p[1]=scores[j++];p[2]=scores[j++]
      return p
   },cuts)
}
