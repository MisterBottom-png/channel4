/** Version 2, the transfer decoder. A mask containing the snare bit
 * requires checking for a recurring low-band competitor. It must not be
 * silently evaluated as the earlier unconditioned waveform experiment.
 * This module and its dependencies are local and stateless across songs.
 */
import {checksum} from '../../../../../src/music/integrity.ts'
import {collectInput,type PreparedPCM} from '../../../../../src/music/tiles.ts'
import {fields} from '../../quiet/fields.ts'
import type {Compact} from '../../quiet/response.ts'
import {patches} from '../../ghost/patch.ts'
import {lowPitch} from '../../triple/low-pitch.ts'
import {local as original} from '../local.ts'
import {paired} from '../paired.ts'
import {archive} from './observation.ts'
import {edits,eligible,logits} from './actions.ts'
import {decode,BASE} from './decoder.ts'
import {edited} from './runtime.ts'
import {propose as guarded} from './orthogonal/conditional.ts'

/** Validate the full envelope before sharing the version 1 matrix
 * reader. Only the waveform decision rule differs. */
export function release(model:Compact){
   const {data,digest}=model
   const size=JSON.stringify(model).length+1
   if(size>50000||Object.keys(model).length!==2||typeof data!=='string')throw Error('Incorrect detector size')
   const text=atob(data),raw=Uint8Array.from(text,c=>c.charCodeAt(0))
   if(raw[BASE+2]!==2||btoa(text)!==data||checksum(raw)!==digest)throw Error('Invalid release detector')
   raw[BASE+2]=1
   const read=decode({data:btoa(text.slice(0,BASE+2)+'\x01'+text.slice(BASE+3)),digest:checksum(raw)})
   if(read.size!==size)throw Error('Unexpected encoding length')
   return read
}

export function current(model:Compact,left:Float32Array,right=left,reference?:Compact,prepared?:PreparedPCM){
   if(!left.length||left.length!==right.length)throw Error('Incorrect stereo lengths')
   const start=performance.now()
   const input=prepared??collectInput(left,right)
   const {pcm,air}=input
   const stage=performance.now()
   try{
      const list=fields(pcm,12000,air)
      const features=performance.now()
      const d=release(model)
      const a=archive(d.t6,d.columns,list,pcm.length/12000,()=>patches(left,right),lowPitch(pcm),{left,right,pcm})
      const timed=performance.now()
      const slots=eligible(a.signal),z=logits(d,a,false,slots)
      const neural=performance.now()
      const located=d.wave?((d.wave&2)?guarded(a.signal):paired(a.signal)).filter(q=>d.wave&(1<<q.k)):[]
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

export {current as local}
