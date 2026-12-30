/** Repeated trials from already decoded local stereo buffers. */
import {checksum} from '../../../../../src/music/integrity.ts'
import type {Compact} from '../../quiet/response.ts'
import {local} from '../local.ts'
import {current} from './transfer.ts'
type Input={left:Float32Array;right:Float32Array}
type Message={model:Compact;audio:Input;variant:'base'|'test'}
const digest=(a:unknown)=>checksum(new TextEncoder().encode(JSON.stringify(a)))
function trial({model,audio,variant}:Message){
   const {left,right}=audio
   const r=variant==='base'?local(model,left,right):current(model,left,right)
   if(r.fallback)throw Error('Fallback in measurement')
   const {duration,wall,proposals,decode,post,hits,frames,base}=r
   return {duration,wall,buffers:r.prepare,proposals,decode,post,
      networkMs:'networkMs' in r?r.networkMs:0,waveMs:'waveMs' in r?r.waveMs:0,
      retained:'retained' in r?r.retained:0,count:frames.length,clock:digest([...frames]),
      reference:digest(base),digest:digest(hits),
      typed:['impact','strike','tick'].map(k=>hits.filter(t=>t.kind===k).length),events:hits.length}
}
let job:Message
function ask(input:'go'|Message){
   if(input==='go')return trial(job)
   job=input
   return 'ready'
}
if(typeof document==='undefined')self.onmessage=e=>self.postMessage(ask(e.data))
else Object.assign(window,{runLocalTrial:ask})
