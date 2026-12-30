/** Offline research harness. The baseline and the experimental
 * corrections share one T6 proposal scan and the same audio clock.
 * This module is deliberately outside the game's dependency graph. */
import {collectInput,type PreparedPCM} from '../../../../src/music/tiles.ts'
import {classify} from '../../../../src/music/transients.ts'
import type {Compact} from '../quiet/response.ts'
import {patches} from '../ghost/patch.ts'
import {fields} from '../quiet/fields.ts'
import {load} from '../triple/correction.ts'
import {lowPitch} from '../triple/low-pitch.ts'
import type {Experiment,Signal,Change} from './types.ts'

export const kinds=['impact','strike','tick'] as const
const check=(ok:boolean)=>{if(!ok)throw Error('Invalid offline drum observation')}
type Fixed=ReturnType<typeof load>
type Events=ReturnType<Fixed['infer']>

function flags(frames:Int32Array,base:Events){
   const accepted=new Uint8Array(frames.length*3)
   let i=0
   for(const t of base){
      while(i<frames.length&&frames[i]/200<t.peak)i++
      const k=kinds.indexOf(t.kind)
      check(k>=0&&frames[i]/200===t.peak&&accepted[i*3+k]===0)
      accepted[i*3+k]=1
   }
   return accepted
}
function edit(inputs:ReturnType<typeof fields>,duration:number,s:Signal,edits:Change[]){
   const scores=s.scores.slice()
   const added=new Uint8Array(scores.length)
   for(const {i,k,score,reason} of edits){
      const u=i*3+k
      check(Number.isSafeInteger(i)&&i>=0&&i<inputs.length&&Number.isInteger(k)&&k>=0&&k<3)
      check(score>s.cuts[k]&&score<=1&&!!reason&&!s.accepted[u]&&!added[u])
      scores[u]=score
      added[u]=1
   }
   let n=0
   const v=[0,0,0]
   const hits=classify(inputs,duration,()=>{
      v[0]=scores[n++];v[1]=scores[n++];v[2]=scores[n++]
      return v
   },s.cuts.slice())
   const mask=flags(s.frames,hits)
   for(let j=0;j<mask.length;j++)check(mask[j]===s.accepted[j]+added[j])
   return hits
}
export function local(model:Compact,left:Float32Array,right=left,experiment?:Experiment,
                      prepared?:PreparedPCM,allowFallback=true){
   check(left.length===right.length)
   const start=performance.now()
   const {pcm,air}=prepared??collectInput(left,right)
   const stage=performance.now()
   const inputs=fields(pcm,12000,air)
   const features=performance.now()
   const decoder=load(model),duration=pcm.length/12000
   const scores=experiment?new Float64Array(3*inputs.length):undefined
   let n=0
   const tap=scores?(p:number[])=>{scores.set(p,n);n+=3}:undefined
   const base=decoder.infer(inputs,duration,()=>patches(left,right),tap,decoder.pitchBank?lowPitch(pcm):undefined)
   const timed=performance.now()
   const frames=Int32Array.from(inputs,a=>a.frame)
   let hits=base,changes:Change[]=[],fallback=false
   if(experiment&&scores)try{
      check(n===scores.length)
      const signal={pcm,left,right,scores,frames,accepted:flags(frames,base),cuts:decoder.cuts.slice()}
      changes=experiment(signal)
      if(changes.length)hits=edit(inputs,duration,signal,changes)
   }catch(error){
      if(!allowFallback)throw error
      hits=base;changes=[];fallback=true
   }
   const end=performance.now()
   return {base,hits,frames,changes,duration,fallback,
      wall:end-start,prepare:stage-start,proposals:features-stage,decode:timed-features,
      post:end-timed,modelBytes:decoder.bytes}
}
