/** Measure the complete detector, including proposal generation and NMS.
 * Run on decoded built-in material, with a matching digest for every event.
 */
import {collectInput} from '../../../../src/music/tiles.ts'
import {checksum} from '../../../../src/music/integrity.ts'
import {transientInputs,classify} from '../../../../src/music/transients.ts'
import {shapeInputs,SHAPE} from '../../../../src/music/hit-shape.ts'
import {transientHead} from '../../../../src/music/hit-model.ts'
import {parameters} from '../../../../src/music/integrity.ts'
import {attachResponse} from '../../../../src/music/hit-response.ts'
import oldModel from '../../../../engine/hits.json' with {type:'json'}
import type {Trial} from './replay.ts'
import {attach} from './duet.ts'
import {patches} from './patch.ts'
import {FIELDS,fields} from '../quiet/fields.ts'
type Request={left:Float32Array;right:Float32Array;count:number;model:Trial}
const now=()=>performance.now()
function run({left,right,count,model}:Request){
 const wall=now()
 const {pcm,air}=collectInput(left,right)
 const prepared=now()
 const old=transientHead(parameters(oldModel.data,oldModel.digest,633),14)
 const stage=now()
 const ref=attachResponse(model.reference)
 const transition=now()
 const detector=attach(model.candidate)
 const end=now()
 const rows=[]
 let expected:number[]=[]
 const duration=pcm.length/12000
 const h=new TextEncoder()
 for(let i=0;i<count+1;i++){
   for(const flag of [[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]][i%6]){
     const start=now()
     const inputs=flag===0?transientInputs(pcm,12000,air):flag===1?shapeInputs(pcm,12000,air):fields(pcm,12000,air)
     const ready=now()
     const accepted=flag===0?classify(inputs,duration,old,oldModel.thresholds):
         flag===1?classify(inputs,duration,ref,model.reference.cuts):detector.infer(inputs,duration,()=>patches(left,right))
     const finish=now()
     if(i===0&&!flag)expected=inputs.map(t=>t.frame)
     if(inputs.length!==expected.length||inputs.some((t,j)=>t.frame!==expected[j]))throw Error('Changed detection opportunities')
     const hash=checksum(h.encode(JSON.stringify(accepted.map(t=>[t.peak,t.kind]))))
     const detailed=checksum(h.encode(JSON.stringify(accepted)))
     const typed=['impact','strike','tick'].map(k=>accepted.filter(t=>t.kind===k).length)
     rows.push({flag,i,front:ready-start,head:finish-ready,total:finish-start,calls:accepted.length,typed,hash,detailed})
   }
 }
 const n=expected.length
 // Lower bound on *typed storage*, not process RAM. The proposal and FFT
 // allocations overlap only partly. Keep costs for the components separate.
 const aux=Math.ceil(pcm.length/120)
 return {seconds:duration,count,n,prepare:prepared-wall,init:[stage-prepared,transition-stage,end-transition],rows,
    payload:[atob(oldModel.data).length,model.reference.head.bytes,detector.bytes],
    arrays:{input12:pcm.byteLength,edge:air.edge.byteLength,features:[41,SHAPE,FIELDS].map(k=>n*k*4),
     referenceFrames:18*aux,candidateFrames:aux*(52+6*4),spectralRing:19*129*4,
     headerAndCalibration:detector.bytes,
     // Window/FFT tables, 5 spectral frames, 64 band slots, 312-float
     // patch, expanded 569-float input, 3 doubles per proposal for
     // each of the raw and conditional buffers in the paired model.
     fullBandTables:(512*2+512*4+2*256*4),
     fullBandScratch:4*(2*512+5*256+64*13*3+312+569),
     pairedLogits:2*3*n*8}}
}
if(typeof document==='undefined'){
 self.onmessage=e=>self.postMessage(run(e.data))
}else{
 Object.assign(window,{trial:run})
}
