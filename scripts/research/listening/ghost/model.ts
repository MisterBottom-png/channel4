/** All outputs are based solely on decoded PCM. Test preparations may
 * supply the same short spectral patches used during training. */
import {classify,type OnsetInput} from '../../../../src/music/transients.ts'
import {run} from '../../../../src/music/pass.ts'
import {fields} from '../quiet/fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import type {Compact} from '../quiet/response.ts'
import {B,PATCH,patches} from './patch.ts'
import {ACOUSTIC,color} from './evidence.ts'
import {dictionary,signature} from './residual.ts'
import {open,sigmoid} from './binary.ts'
import {adjust} from './context.ts'
import {localPeaks,temporal} from './temporal.ts'

type Reader=()=>{write:(frame:number,x:Float32Array)=>void}
type Observe=(y:number[])=>void
export function attach(spec:Compact){
 const state=open(spec)
 const {atoms,kernel,first,scale,cuts,bytes,width,columns}=state
 const make=kernel?temporal(kernel):null
 const numeric=columns.findIndex(k=>k>=ACOUSTIC)
 const ordinary=numeric<0?columns.length:numeric
 const extended=columns[ordinary-1]>=361
 function* inferSteps(inputs:OnsetInput[],duration:number,read:Reader,observe?:Observe){
    const n=inputs.length,scores=new Float64Array(n*3)
    const v=new Float64Array(width),signal=new Float32Array(ACOUSTIC)
    const raw=new Float32Array(PATCH)
    const write=color(),atom=signature()
    const block=atoms?new Float32Array(n*5*B):null
    if(block){
       const measure=read()
       for(let i=0;i<n;i++){
           if((i&31)===0)yield .34*i/n
           measure.write(inputs[i].frame,raw)
           atom(raw,block,i*5*B)
       }
    }
    const reference=kernel?.m===40?localPeaks(inputs,read().write):null
    const repeats=atoms&&atoms.threshold<1?2:1,begin=block ? .34 : 0
    for(let pass=0;pass<repeats;pass++){
       const measure=(extended||make)?read():null
       const compute=atoms&&block?dictionary(atoms,inputs,block,pass?Float64Array.from(scores,sigmoid):undefined):null
       for(let i=0;i<n;i++){
          if((i&31)===0)yield begin+(.94-begin)*(pass+i/n)/repeats
          const c=inputs[i]
          if(c.values.length!==361)throw Error('Incorrect proposal')
          signal.set(c.values)
          if(measure)measure.write(c.frame,raw)
          if(extended)write(raw,signal)
          for(let j=0;j<ordinary;j++)v[j]=signal[columns[j]]
          if(compute){
             const values=compute(i)
             for(let j=ordinary;j<columns.length;j++)v[j]=values[columns[j]-ACOUSTIC]
          }
          if(make)make(raw,reference,i,v,ordinary)
          scores.set(first(v),3*i)
       }
    }
    adjust(inputs,scores,state)
    yield .96
    let j=0
    const y=[0,0,0]
    return classify(inputs,duration,()=>{
        for(let k=0;k<3;k++){
           const p=y[k]=sigmoid(scores[j++]*scale[k*2]+scale[k*2+1])
           if(!Number.isFinite(p))throw Error('Invalid drum score')
        }
        observe?.(y)
        return y
    },cuts)
 }
 function infer(...args:Parameters<typeof inferSteps>){return run(inferSteps(...args))}
 function detect(left:Float32Array,right=left,observe?:Observe){
    const {pcm,air}=collectInput(left,right)
    const inputs=fields(pcm,12000,air)
    return infer(inputs,pcm.length/12000,()=>patches(left,right),observe)
 }
 return {infer,inferSteps,detect,bytes,cuts,width}
}
