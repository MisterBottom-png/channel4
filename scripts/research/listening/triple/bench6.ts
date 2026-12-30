/** Only one detector receives the buffer in each trial. Cold parse
 * and full proposal generation are included. Application playback,
 * browser file decode, and the final integrity measurement are separate. */
import {checksum} from '../../../../src/music/integrity.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {attach} from '../ghost/duet.ts'
import {patches} from '../ghost/patch.ts'
import {fields} from '../quiet/fields.ts'
import type {Compact} from '../quiet/response.ts'
import {load} from './correction.ts'
import {lowPitch} from './low-pitch.ts'
type Input={left:Float32Array;right:Float32Array}
type Message={model:Compact;audio:Input;variant:'base'|'test'}
const digest=(a:unknown)=>checksum(new TextEncoder().encode(JSON.stringify(a)))
function trial({model,audio,variant}:Message){
 const {left,right}=audio
 const start=performance.now()
 const {pcm,air}=collectInput(left,right)
 const s=performance.now()
 const list=fields(pcm,12000,air)
 const t=performance.now()
 const read=()=>patches(left,right)
 const duration=pcm.length/12000
 const hits=(()=>{
    if(variant==='base')return attach(model).infer(list,duration,read)
    const m=load(model)
    return m.infer(list,duration,read,undefined,m.pitchBank?lowPitch(pcm):undefined)
 })()
 const finish=performance.now()
 return {duration,wall:finish-start,buffers:s-start,proposals:t-s,decode:finish-t,
    count:list.length,clock:digest(list.map(v=>v.frame)),digest:digest(hits),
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
