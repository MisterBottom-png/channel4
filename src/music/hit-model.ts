import { INPUTS } from './transients.ts'

/** One shared hidden layer, independent output scores, no external
 * dependencies. Production coefficients are decoded once. Accumulate in
 * JS numbers to keep the threshold comparison stable across browsers. */
export function transientHead(parameters:ArrayLike<number>,hidden:number,outputs=3){
  const count=hidden?(INPUTS+1)*hidden+(hidden+1)*outputs:(INPUTS+1)*outputs
  if(parameters.length!==count)throw Error('Incorrect transient model dimensions')
  const h=new Float64Array(hidden)
  const base=(INPUTS+1)*hidden
  return (input:Float32Array)=>{
    for(let i=0;i<hidden;i++){
      let total=parameters[INPUTS*hidden+i]
      for(let j=0;j<INPUTS;j++)total+=input[j]*parameters[j*hidden+i]
      h[i]=Math.tanh(total)
    }
    const a=hidden?h:input
    const response:number[]=[]
    for(let k=0;k<outputs;k++){
      let sum=parameters[base+a.length*outputs+k]
      for(let j=0;j<a.length;j++)sum+=a[j]*parameters[base+j*outputs+k]
      response.push(1/(1+Math.exp(-sum)))
    }
    return response
  }
}
