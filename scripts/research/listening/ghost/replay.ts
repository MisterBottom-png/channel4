/** Detector-only prediction. No annotation or source identifier reaches this module.
 * Controls and challenger share exactly the same proposals and sample clock.
 */
import type {Air} from '../../../../src/music/tiles.ts'
import type {HitResponse} from '../../../../src/music/hit-response.ts'
import {attachResponse} from '../../../../src/music/hit-response.ts'
import {classify, type OnsetInput} from '../../../../src/music/transients.ts'
import {parameters} from '../../../../src/music/integrity.ts'
import {transientHead} from '../../../../src/music/hit-model.ts'
import {SHAPE} from '../../../../src/music/hit-shape.ts'
import type {Compact} from '../quiet/response.ts'
import {attach} from './duet.ts'
import {patches} from './patch.ts'
import {fields} from '../quiet/fields.ts'
import small from '../../../../engine/hits.json' with {type:'json'}

export interface Trial {
  candidate: Compact
  reference: HitResponse
}
export const detectorNames=['old','reference','next'] as const
export type Id=typeof detectorNames[number]
export function players({candidate,reference}:Trial){
 const old=transientHead(parameters(small.data,small.digest,633),14)
 const previous=attachResponse(reference)
 const model=attach(candidate)
 const columns=reference.head.inputs
 if(columns.length!==137||reference.head.bytes!==4168)throw Error('Incorrect reference')
 const pad=new Float32Array(SHAPE)
 const corrected=(v:Float32Array)=>{
    for(let i=0;i<columns.length;i++)pad[columns[i]]=v[i]
    return previous(pad)
 }
 const cuts={old:small.thresholds,reference:reference.cuts,next:model.cuts}
 function predict(id:Id,inputs:OnsetInput[],duration:number,left:Float32Array,right:Float32Array,trace?:(v:number[])=>void){
    if(id==='next')return model.infer(inputs,duration,()=>patches(left,right),trace)
    return classify(inputs,duration,v=>{
        const values=id==='old'?old(v.subarray(0,41)):corrected(v)
        trace?.(values)
        return values
    },cuts[id])
 }
 function test(pcm:Float32Array,air:Air,saveProposals:boolean,left:Float32Array,right=left){
    const t0=performance.now()
    const inputs=fields(pcm,12000,air)
    const duration=pcm.length/12000
    const front=performance.now()-t0
    const total=inputs.length
    const trace=saveProposals?new Uint16Array(total*10):null
    if(trace)for(let i=0;i<total;i++){
       if(inputs[i].frame>65535)throw Error('Unrepresentable proposal time')
       trace[i*10]=inputs[i].frame
    }
    const rows=detectorNames.map((id,j)=>{
      const start=performance.now()
      let n=0
      const events=predict(id,inputs,duration,left,right,trace?v=>{
         for(let k=0;k<3;k++)trace[10*n+j*3+k+1]=Math.round(v[k]*65535)
         n++
      }:undefined)
      if(trace&&n!==total)throw Error('Incomplete probability record')
      return {id,events,cost:performance.now()-start}
    })
    return {duration,total,front,rows,trace}
 }
 return {test,cuts,predict,model}
}
