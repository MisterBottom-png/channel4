/** Candidate and A/B reference in one pass. This is a research-only
 * browser dependency graph and has no IO, fetch or persistence layer. */
import {collectInput,type PreparedPCM} from '../../../../../src/music/tiles.ts'
import {classify} from '../../../../../src/music/transients.ts'
import {fields} from '../../quiet/fields.ts'
import type {Compact} from '../../quiet/response.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {local as original} from '../local.ts'
import type {Change} from '../types.ts'
import {archive,type Observation} from './observation.ts'
import {edits,eligible,logits,propose} from './actions.ts'
import {decode,type Decoder} from './decoder.ts'

export function predict(d:Decoder,a:Observation){
   const slots=eligible(a.signal)
   const z=logits(d,a,false,slots)
   const local=propose(d,a)
   return edits(d,a.signal,z,local,slots)
}
export function edited(a:Observation,changes:Change[],cuts=a.signal.cuts){
   const v=a.signal.scores.slice()
   for(const c of changes)v[c.i*3+c.k]=c.score
   let i=0
   const result=[0,0,0]
   return classify(a.inputs,a.duration,()=>{
      result[0]=v[i++];result[1]=v[i++];result[2]=v[i++]
      return result
   },cuts.slice())
}
export function local(model:Compact,left:Float32Array,right=left,reference?:Compact,prepared?:PreparedPCM){
   if(!left.length||left.length!==right.length)throw Error('Incorrect stereo lengths')
   const start=performance.now()
   const input=prepared??collectInput(left,right)
   const {pcm,air}=input
   const stage=performance.now()
   try{
      const list=fields(pcm,12000,air)
      const features=performance.now()
      const d=decode(model)
      const a=archive(d.t6,d.columns,list,pcm.length/12000,()=>patches(left,right),lowPitch(pcm),{left,right,pcm})
      const timed=performance.now()
      const slots=eligible(a.signal),z=logits(d,a,false,slots)
      const neural=performance.now()
      const located=propose(d,a)
      const wave=performance.now()
      const changes=edits(d,a.signal,z,located,slots)
      const hits=changes.length?edited(a,changes):a.hits
      const end=performance.now()
      return {hits,base:a.hits,frames:a.signal.frames,changes,duration:a.duration,fallback:false,
         retained:a.retained,wall:end-start,prepare:stage-start,proposals:features-stage,
         decode:timed-features,post:end-timed,networkMs:neural-timed,waveMs:wave-neural,
         modelBytes:d.bytes,bytes:d.size}
   }catch(error){
      if(!reference)throw error
      const result=original(reference,left,right,undefined,input,false)
      return {...result,retained:0,wall:performance.now()-start,prepare:stage-start,
         networkMs:0,waveMs:0,bytes:JSON.stringify(reference).length+1,fallback:true}
   }
}
