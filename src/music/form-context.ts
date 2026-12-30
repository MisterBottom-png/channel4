import { parameters } from './integrity.ts'
import { EXTRA, STRIDE, WIDTH } from './form-input.ts'
import { proposals } from './form-model.ts'
import { run } from './pass.ts'

export const functions=['intro','verse','pre-chorus','chorus','bridge','instrumental','outro'] as const
export type FunctionTag=typeof functions[number]
export interface PackedForm {
  version:number; width:number; threshold:number; labels:string[]; data:string; digest:string
}
interface Kernel {
  n:number; m:number; w:number; d:number; weights:Float32Array; bias:Float32Array
}
export interface FormModel {width:number; threshold:number; joint:boolean; layers:Kernel[]}
export interface ContextPrediction {
  /** Salience, not calibrated posterior probabilities. */
  p:Float32Array
  borders:number[]
  /** Frame-major function scores. Absent for the boundaries-only ablation. */
  roles?:Float32Array
}
export const dilations=[1,1,2,4,8,16,32,64,96,5,1,1]
export function layout(width:number,joint:boolean){
  if(width!==WIDTH&&width!==WIDTH+EXTRA)throw Error('Unsupported form inputs')
  return dilations.map((d,i)=>{
    const last=i===dilations.length-1
    return {n:i===0?width:24,m:last?(joint?11:4):24,w:last?1:3,d}
  })
}

/** The training export folds inference BatchNorm into each kernel.
 * File order is [output, tap, input], bias last. The topology is fixed,
 * including the number and order of labels and all skip coefficients. */
export function unpackForm(packed:PackedForm,reference?:Float32Array):FormModel{
  const {width,threshold,labels}=packed
  const joint=labels.length>0
  if(packed.version!==1||!(threshold>=.15&&threshold<=.91)||
    joint&&labels.join()!==functions.join())throw Error('Invalid form model')
  const dims=layout(width,joint)
  const count=dims.reduce((s,x)=>s+x.m*(x.n*x.w+1),0)
  const data=reference??parameters(packed.data,packed.digest,count)
  if(data.length!==count)throw Error('Form size mismatch')
  let pos=0
  function read(k:number){pos+=k;return data.subarray(pos-k,pos)}
  return {width,threshold,joint,layers:dims.map(x=>({...x,weights:read(x.m*x.w*x.n),bias:read(x.m)}))}
}

export function extended(features:Float32Array,extra:Float32Array){
  const count=features.length/WIDTH
  if(extra.length!==count*EXTRA)throw Error('Mismatched form frames')
  const x=new Float32Array(features.length+extra.length)
  for(let i=0;i<count;i++){
    x.set(features.subarray(i*WIDTH,(i+1)*WIDTH),i*(WIDTH+EXTRA))
    x.set(extra.subarray(i*EXTRA,(i+1)*EXTRA),i*(WIDTH+EXTRA)+WIDTH)
  }
  return x
}

/** Linear activation storage. Only the current and previous feature
 * map are live. A symmetric model uses a second pass in reverse order.
 * Directional models use a single pass so entrances retain their sign. */
export function* predictSteps(model:FormModel,input:Float32Array){
  const frames=input.length/model.width
  if(!Number.isInteger(frames)||frames<1)throw Error('Invalid form length')
  const p=new Float32Array(frames),roles=model.joint?new Float32Array(frames*functions.length):undefined
  const scratch=[new Float32Array(frames*24),new Float32Array(frames*24)]
  const passes=model.joint||model.width!==WIDTH?1:2
  for(let pass=0;pass<passes;pass++){
    let values=input
    for(let i=0;i<model.layers.length;i++){
      const {n,m,d,w,weights,bias}=model.layers[i]
      const last=i===model.layers.length-1
      const next=scratch[i%2],stride=d*n,mid=w>>1
      for(let t=0;t<frames;t++){
        if(t%128===0)yield (pass+(i+t/frames)/model.layers.length)/passes
        const base=t*n,first=t<d?mid:0,stop=t+d>=frames?mid+1:w
        for(let y=0;y<m;y++){
          let z=bias[y]+(i&&!last?.83*values[base+y]:0)
          for(let f=first;f<stop;f++){
            const offset=(y*w+(pass?w-f-1:f))*n,row=base+(f-mid)*stride
            for(let k=0;k<n;k++)z+=values[row+k]*weights[offset+k]
          }
          next[t*m+y]=last?z:Math.max(0,z)
        }
      }
      values=next
    }
    const dim=model.layers[model.layers.length-1].m
    for(let i=0;i<frames;i++){
      p[i]+=values[dim*i]/passes
      if(roles){
        let max=-Infinity,norm=0
        for(let j=0;j<functions.length;j++)max=Math.max(max,values[dim*i+4+j])
        const k=i*functions.length
        for(let j=0;j<functions.length;j++){
          roles[k+j]=Math.exp(values[dim*i+4+j]-max)
          norm+=roles[k+j]
        }
        for(let j=0;j<functions.length;j++)roles[k+j]/=norm
      }
    }
  }
  for(let i=0;i<p.length;i++)p[i]=1/(1+Math.exp(-p[i]))
  return {p,borders:proposals(p,model.threshold),roles} satisfies ContextPrediction
}
export function predict(model:FormModel,input:Float32Array){return run(predictSteps(model,input))}

/** Marginalize frame evidence inside the detected segment. Lower the
 * authority of a close runner-up and of the edges of a longer interval. */
export function segmentEvidence(scores:Float32Array|undefined,start:number,end:number){
  const evidence=new Float32Array(functions.length)
  let count=0
  if(scores)for(let i=Math.max(0,Math.ceil(start/STRIDE));i*STRIDE<end&&i*functions.length<scores.length;i++){
    const w=.3+.7*Math.min(1,(i*STRIDE-start)/2,(end-i*STRIDE)/2)
    for(let j=0;j<functions.length;j++)evidence[j]+=scores[i*functions.length+j]*w
    count+=w
  }
  if(count)for(let j=0;j<functions.length;j++)evidence[j]/=count
  const order=functions.map((_,i)=>i).sort((a,b)=>evidence[b]-evidence[a])
  const pick=order[0]
  return {pick,name:functions[pick],strength:evidence[pick],margin:evidence[pick]-evidence[order[1]]}
}
