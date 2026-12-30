import { describe,STRIDE,WIDTH } from './form-input.ts'

export interface BoundaryNetwork {
  stride:number
  threshold:number
  layers:{n:number;m:number;d:number;w:number;coefficients:number[];bias:number[]}[]
}

/** Device-local inference. Inputs are change descriptors, with no audio,
 * chroma bin identities or estimates of the song's bar count in the model. */
export function probabilities(model:BoundaryNetwork,input:Float32Array){
  const frames=input.length/WIDTH
  if(!Number.isInteger(frames)||model.stride!==STRIDE)throw Error('Invalid boundary features')
  const last=model.layers.length-1
  const p=new Float32Array(frames)
  // Reversing the tap order equals convolution on reversed signals, with
  // the outputs then reversed. Avoid reversing allocations at every layer.
  for(const direction of [1,-1]){
    let values=input
    for(let i=0;i<model.layers.length;i++){
      const {n,m,d,w,coefficients,bias}=model.layers[i]
      const next=new Float32Array(frames*m)
      const weights=new Float32Array(coefficients.length)
      for(let f=0;f<w;f++)for(let y=0;y<m;y++)for(let x=0;x<n;x++)
        weights[(f*m+y)*n+x]=coefficients[(y*n+x)*w+(direction===1?f:w-f-1)]
      const step=Math.floor(w/2)
      const residual=i>0&&i!==last
      for(let t=0;t<frames;t++){
        const start=Math.max(0,step-Math.floor(t/d))
        const stop=Math.min(w,step+1+Math.floor((frames-1-t)/d))
        for(let y=0;y<m;y++){
          let z=bias[y]+(residual?.72*values[t*n+y]:0)
          for(let f=start;f<stop;f++){
            const offset=(f*m+y)*n
            const row=(t+d*(f-step))*n
            for(let x=0;x<n;x++)z+=values[row+x]*weights[offset+x]
          }
          next[t*m+y]=i===last?z:Math.max(0,z)
        }
      }
      values=next
    }
    for(let t=0;t<frames;t++)p[t]+=.5*values[t]
  }
  for(let t=0;t<frames;t++)p[t]=1/(1+Math.exp(-p[t]))
  return p
}
export function proposals(p:Float32Array,threshold:number){
  const maxima:number[]=[]
  for(let i=10;i<=p.length-10;i++)
    if(p[i]>=threshold&&p[i]>=p[i-1]&&p[i]>p[i+1])maxima.push(i)
  const keep:number[]=[]
  for(const i of maxima.sort((a,b)=>p[b]-p[a])){
    if(keep.every(x=>Math.abs(i-x)*STRIDE>=8))keep.push(i)
  }
  return keep.sort((a,b)=>a-b).map(i=>i*STRIDE)
}
export function boundaries(model:BoundaryNetwork,chroma:Float32Array,hz:number){
  const p=probabilities(model,describe(chroma,hz))
  return {p,borders:proposals(p,model.threshold)}
}
