/** Measure a single detector, without the other reference models running. */
import {checksum} from '../../../../src/music/integrity.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {transientInputs,classify} from '../../../../src/music/transients.ts'
import {shapeInputs} from '../../../../src/music/hit-shape.ts'
import {transientHead} from '../../../../src/music/hit-model.ts'
import {parameters} from '../../../../src/music/integrity.ts'
import {attachResponse} from '../../../../src/music/hit-response.ts'
import type {HitResponse} from '../../../../src/music/hit-response.ts'
import type {Compact} from '../quiet/response.ts'
import {attach} from './duet.ts'
type Input={left:Float32Array;right:Float32Array}
type Legacy={data:string;digest:string;thresholds:number[]}
type Message={model:Compact|HitResponse|Legacy;audio:Input;variant:'old'|'reference'|'next'}
function trial({model,audio,variant}:Message){
 const {left,right}=audio
 const start=performance.now()
 const hits=(()=>{
   if(variant==='next')return attach(model as Compact).detect(left,right)
   const {pcm,air}=collectInput(left,right)
   const span=pcm.length/12000
   if(variant==='old'){
      const spec=model as Legacy
      const project=transientHead(parameters(spec.data,spec.digest,633),14)
      return classify(transientInputs(pcm,12000,air),span,project,spec.thresholds)
   }
   const spec=model as HitResponse
   return classify(shapeInputs(pcm,12000,air),span,attachResponse(spec),spec.cuts)
 })()
 const wall=performance.now()-start
 const digest=checksum(new TextEncoder().encode(JSON.stringify(hits)))
 return {wall,digest,events:hits.length}
}
let job:Message
self.onmessage=e=>{
 if(e.data==='go')self.postMessage(trial(job))
 else {job=e.data;self.postMessage('ready')}
}
