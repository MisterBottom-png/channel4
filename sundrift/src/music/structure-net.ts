/** Quantized local / full-context model for 4 Hz structural features.
 * 1 s context summarizes absolute time even through rubato and silence.
 * All affine transforms, including the two state heads, share the on-device
 * SIMD kernel with part recognition. The scalar path is bit-identical. */
import {clamp} from '../math.ts'
import {checksum} from './integrity.ts'
import {bytes,makeScalar,makeSIMD,type Matrix,type Mul} from './matrix.ts'
import {stage,run} from './pass.ts'
import {recoverBorders} from './form-peaks.ts'

export interface Architecture {
  width:number
  hidden:number
  variant:string
}
export interface PackedHierarchy extends Architecture {
  version:number
  data:string
  digest:string
  threshold:number
}
export type Format='int8'|'split'
interface Operation {
  name:string
  input:number
  output:number
  gap:number
  residual:number
  linear:boolean
}
interface Kernel extends Operation {
  matrix:Matrix
  reference?:Float32Array
}
export interface Encoder extends Architecture {
  threshold:number
  simd:boolean
  layers:Record<string,Kernel>
  mul:Mul
}
const round8=(n:number)=>Math.ceil(n/8)*8
function spec(name:string,input:number,output:number,gap=0,residual=0,linear=false):Operation{
  return {name,input,output,gap,residual,linear}
}
export function design({width,hidden:h,variant}:Architecture){
  const flags=variant.split('-')
  const path=(prefix:string,gaps:number[])=>gaps.map((gap,i)=>spec(prefix+'.blocks.'+i,h,h,gap,.83))
  return [
    spec('start',width,h,1),
    ...path('fine',[1,2,4,8,16]),
    ...flags.includes('state')?[spec('broad.project',h,2*h,0,0,true),spec('broad.back',h*3,h,0,0,true)]:[],
    ...path('long',[32,64,96,5,1]),
    ...flags.includes('scales')?[spec('merge',h*2,h)]:[],
    ...flags.includes('dual')?path('types',[16,32,64,64,8]):[],
    spec('boundary',h,4,0,0,true),spec('function',h,7,0,0,true)
  ]
}
export function stamp({version,data,width,hidden,variant,threshold}:Omit<PackedHierarchy,'digest'>){
  return checksum(new TextEncoder().encode(JSON.stringify([version,width,hidden,variant,threshold,data])))
}
export function unpack(packed:PackedHierarchy,program?:{program:string;kernel:string},reference?:Record<string,Float32Array>):Encoder{
  const {version,width,hidden,threshold,variant}=packed
  if(version!==1||!([69,109,136].includes(width))||![16,24,32,40,48].includes(hidden)||
    !variant.split('-').every(k=>['local','dual','state','scales'].includes(k))||
    !(threshold>.08&&threshold<.97)||packed.data.length>396000||stamp(packed)!==packed.digest)
    throw Error('Invalid local structure parameters')
  const raw=bytes(packed.data)
  const view=new DataView(raw.buffer)
  let pos=0
  const layers:Record<string,Kernel>={}
  for(const item of design(packed)){
    const input=round8(item.input),{output,gap}=item
    const length=input*output*(gap?3:1)
    const w=new Int8Array(raw.buffer,pos,length)
    pos+=length
    const next=()=>{
      const v=view.getFloat32(pos,true);pos+=4
      if(!Number.isFinite(v))throw Error('Nonfinite parameter')
      return v
    }
    const scale=Float32Array.from({length:output},next),bias=Float32Array.from({length:output},next)
    if(scale.some(v=>v<=0||v>=1))throw Error('Invalid weight scale')
    const ref=reference?.[item.name]
    if(ref&&ref.length!==length)throw Error('Invalid comparison transform')
    layers[item.name]={...item,reference:ref,matrix:{input,output,gap,w,scale,bias}}
  }
  if(pos!==raw.length)throw Error('Invalid structural model size')
  const simd=program&&makeSIMD(program.program,program.kernel)
  return {width,hidden,threshold,variant,layers,simd:!!simd,mul:simd??makeScalar()}
}
function* convolve(input:Float32Array,k:Kernel,mul:Mul,format:Format,tile:number){
  const {gap,input:n,output:m,matrix,residual,linear,reference}=k
  const count=input.length/n
  const out=new Float32Array(count*m)
  const width=matrix.input,window=gap?3:1
  let maximum=1e-7
  for(let i=0;i<input.length;i++)maximum=Math.max(maximum,Math.abs(input[i]))
  const split=format==='split',scale=maximum/(split?16129:127)
  const hi=new Int8Array(count*width)
  const lo=split?new Int8Array(hi.length):null
  if(!reference)for(let f=0;f<count;f++){
    for(let i=0;i<n;i++){
      const v=Math.round(input[f*n+i]/scale),slot=f*width+i
      if(lo){hi[slot]=Math.round(v/127);lo[slot]=v-hi[slot]*127}
      else hi[slot]=v
    }
  }
  // With the widest head, 128 rows + 192 rows of context stay below
  // 256 KiB. No artificial zero padding inside a recording.
  for(let a=0;a<count;a+=tile){
    yield a/count
    const end=Math.min(count,a+tile),left=Math.max(0,a-gap),right=Math.min(count,end+gap)
    const evaluate=(x:Int8Array)=>mul(x.subarray(left*width,right*width),matrix)
    const high=reference?undefined:evaluate(hi)
    const top=lo?high?.slice():high
    const low=lo&&!reference?evaluate(lo):null
    for(let f=a;f<end;f++)for(let j=0;j<m;j++){
      const slot=(f-left)*m+j
      let level=matrix.bias[j]
      if(reference){
        for(let l=0;l<window;l++){
          const t=f+(l-1)*gap,base=(j*window+l)*width
          if(t<0||t>=count)continue
          for(let i=0;i<n;i++)level+=input[t*n+i]*reference[base+i]
        }
      }else level+=scale*matrix.scale[j]*(low?127*top![slot]+low[slot]:top![slot])
      if(residual)level+=residual*input[f*n+j]
      out[f*m+j]=linear?level:Math.max(0,level)
    }
  }
  return out
}
function concat(a:Float32Array,b:Float32Array,n:number){
  const x=new Float32Array(a.length*2)
  for(let k=0;k<a.length;k+=n){
    x.set(a.subarray(k,k+n),k*2);x.set(b.subarray(k,k+n),k*2+n)
  }
  return x
}
export function* hierarchySteps(model:Encoder,input:Float32Array,format:Format='int8',tile=128,decode=true){
  const {layers,hidden:h}=model
  const frames=input.length/model.width
  if(!Number.isInteger(frames)||frames<1||tile<1||tile>256||!Number.isInteger(tile))throw Error('Invalid structural input')
  const depth=Object.keys(layers).length
  let done=0
  function* layer(name:string,x:Float32Array){
    return yield* stage(convolve(x,layers[name],model.mul,format,tile),done/depth,++done/depth)
  }
  function* path(name:string,x:Float32Array){
    for(let i=0;i<5;i++)x=yield* layer(name+'.blocks.'+i,x)
    return x
  }
  const fine=yield* path('fine',yield* layer('start',input))
  let ctx=fine
  if(layers['broad.project']){
    const count=Math.ceil(frames/4)
    const pooled=new Float32Array(count*h)
    for(let f=0;f<frames;f++){
      const j=f>>2,weight=1/Math.min(4,frames-j*4)
      for(let i=0;i<h;i++)pooled[j*h+i]+=fine[f*h+i]*weight
    }
    const projected=yield* layer('broad.project',pooled)
    const wide=new Float32Array(pooled.length*3)
    for(let j=0;j<count;j++)wide.set(pooled.subarray(j*h,j*h+h),3*h*j)
    for(const direction of [0,1]){
      const memory=new Float32Array(h)
      for(let k=0;k<count;k++){
        const j=direction?count-1-k:k,at=j*h*2
        for(let i=0;i<h;i++){
          const alpha=.012+.272/(1+Math.exp(projected[at+h+i]))
          memory[i]+=alpha*(projected[at+i]-memory[i])
          wide[(j*3+1+direction)*h+i]=memory[i]
        }
      }
    }
    const y=yield* layer('broad.back',wide)
    ctx=new Float32Array(fine.length)
    for(let i=0;i<frames;i++){
      const pos=clamp((i+.5)/4-.5,0,count-1)
      const l=Math.floor(pos),r=Math.min(count-1,l+1),t=pos-l
      for(let k=0;k<h;k++)ctx[i*h+k]=Math.max(0,fine[i*h+k]+(1-t)*y[l*h+k]+t*y[r*h+k])
    }
  }
  const long=yield* path('long',ctx)
  const result=layers.merge?yield* layer('merge',concat(fine,long,h)):long
  const tags=layers['types.blocks.0']?yield* path('types',ctx):long
  const response=yield* layer('boundary',result)
  const roles=yield* layer('function',tags)
  const p=new Float32Array(frames)
  for(let i=0;i<frames;i++){
    p[i]=1/(1+Math.exp(-response[i*4]))
    let norm=0,top=-Infinity
    for(let j=i*7;j<(i+1)*7;j++)top=Math.max(top,roles[j])
    for(let j=i*7;j<(i+1)*7;j++)norm+=roles[j]=Math.exp(roles[j]-top)
    for(let j=i*7;j<(i+1)*7;j++)roles[j]/=norm
  }
  if(!p.every(Number.isFinite)||!roles.every(Number.isFinite))throw Error('Invalid form prediction')
  return {p,roles,borders:decode?recoverBorders(p,roles,model.threshold):[]}
}
export function hierarchy(...params:Parameters<typeof hierarchySteps>){return run(hierarchySteps(...params))}
