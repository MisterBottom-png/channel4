/** Paired CPU test of the incremental detector. Not the cost of a ride.
 * Inputs, weights and Worker script are entirely in memory. */
import {collectInput} from '../../../../src/music/tiles.ts'
import {checksum} from '../../../../src/music/integrity.ts'
import {transientInputs,classify} from '../../../../src/music/transients.ts'
import {shapeInputs,SHAPE} from '../../../../src/music/hit-shape.ts'
import {localHits,transientModel} from '../../../../src/music/hits.ts'
import {attachResponse,type HitResponse} from '../../../../src/music/hit-response.ts'

type Request={left:Float32Array;right:Float32Array;count:number;model:HitResponse}
const now=()=>performance.now()
function run({left,right,count,model}:Request){
 const wall=now()
 const {pcm,air}=collectInput(left,right)
 const prepared=now()
 if(!transientModel())throw Error('Missing reference model')
 const stage=now()
 const predict=attachResponse(model)
 const end=now()
 const rows=[]
 let expected:number[]=[]
 for(let i=0;i<count+1;i++){
   for(const flag of i%2?[1,0]:[0,1]){
     const start=now()
     const inputs=flag?shapeInputs(pcm,12000,air):transientInputs(pcm,12000,air)
     const ready=now()
     const accepted=flag?classify(inputs,pcm.length/12000,predict,model.cuts):localHits(inputs,pcm.length/12000)
     const finish=now()
     if(i===0&&!flag)expected=inputs.map(t=>t.frame)
     if(inputs.length!==expected.length||inputs.some((t,j)=>t.frame!==expected[j]))throw Error('Changed detection opportunities')
     const hash=checksum(new TextEncoder().encode(JSON.stringify(accepted.map(t=>[t.peak,t.kind]))))
     rows.push({flag,i,front:ready-start,head:finish-ready,total:finish-start,calls:accepted.length,hash})
   }
 }
 const n=expected.length
 return {seconds:pcm.length/12000,count,n,prepare:prepared-wall,oldInit:stage-prepared,newInit:end-stage,rows,
    payload:model.head.bytes,
    auxiliary:{spectral:Math.ceil(pcm.length/120)*18,context:(SHAPE-41)*n*4,expanded:n*SHAPE*4}}
}
if(typeof document==='undefined'){
   self.onmessage=e=>self.postMessage(run(e.data))
}else{
   Object.assign(window,{trial:run})
}
