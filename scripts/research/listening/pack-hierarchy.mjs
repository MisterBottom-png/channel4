/** Freeze a locally fitted structural model, folding BatchNorm into the
 * convolution, zero padding SIMD rows, and assigning independent scales. */
import {strict as assert} from 'node:assert'
import {writeFileSync as write} from 'node:fs'
import {unseal} from './inputs.mjs'
import {stamp,design,unpack} from '../../../src/music/structure-net.ts'
export function encode({config,state,selection},threshold=selection.threshold){
 const data=[],reference={}
 for(const {name,input:n,output:m,gap} of design(config)){
   const direct=!!state[name+'.weight']
   const get=(k)=>state[name+'.'+k]
   const w=get(direct?'weight':'layer.weight')
   const width=Math.ceil(n/8)*8,taps=gap?3:1
   const weights=new Float32Array(m*taps*width)
   const q=new Int8Array(weights.length)
   const bias=new Float32Array(m),scale=new Float32Array(m)
   assert.equal(w.length,m)
   for(let j=0;j<m;j++){
     assert.equal(w[j].length,n)
     const factor=direct?1:get('norm.weight')[j]/Math.sqrt(get('norm.running_var')[j]+1e-5)
     bias[j]=direct?get('bias')[j]:get('norm.bias')[j]-get('norm.running_mean')[j]*factor
     const offset=j*taps*width
     let max=1e-8
     for(let i=0;i<n;i++){
       assert.equal(w[j][i].length,taps)
       for(let l=0;l<taps;l++){
         const v=weights[offset+l*width+i]=w[j][i][l]*factor
         max=Math.max(max,Math.abs(v))
       }
     }
     scale[j]=max/127
     for(let a=offset;a<offset+taps*width;a++)q[a]=Math.round(weights[a]/scale[j])
   }
   reference[name]=weights
   data.push(Buffer.from(q.buffer))
   for(const a of [scale,bias]){
     const buf=Buffer.alloc(a.byteLength)
     a.forEach((v,i)=>buf.writeFloatLE(v,4*i))
     data.push(buf)
   }
 }
 const spec={...config,version:1,data:Buffer.concat(data).toString('base64'),threshold}
 const packed={...spec,digest:stamp(spec)}
 unpack(packed)
 return {reference,packed}
}
if(import.meta.main){
 const [src,dest,t]=process.argv.slice(2)
 const {packed}=encode(unseal(src),t?+t:undefined)
 write(dest,JSON.stringify(packed)+'\n',{flag:'wx'})
 console.log(packed.variant,packed.hidden,packed.width,packed.threshold,packed.digest,Buffer.from(packed.data,'base64').length)
}
