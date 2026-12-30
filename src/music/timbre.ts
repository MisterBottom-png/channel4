/** Fixed-precision mixed activity and per-part probabilities. The model
 * and SIMD bytes are local data. The caller decides which estimates are
 * suitable for motion. Other/unknown, speech and singing are distinct. */
import {checksum} from './integrity.ts'
import {COLOR,GLOBAL,LOCAL} from './color.ts'
import {SOURCES} from './field.ts'

export const MIX=24,SLOT=9,READOUT=MIX+SLOT*SOURCES
const TILE=256
export interface TimbreFile {
  version:number
  group:number
  line:number
  gaps:number[]
  delays:number[]
  data:string
  program:string
  digest:string
  kernel:string
}
interface Matrix {
  input:number
  output:number
  gap:number
  scale:Float32Array
  bias:Float32Array
  w:Int8Array
}
type Mul=(x:Int8Array,m:Matrix)=>Int32Array
function makeScalar():Mul{
  const result=new Int32Array((TILE+80)*48)
  return (x,{input:n,output:m,gap,w})=>{
    const frames=x.length/n
    let at=0
    for(let i=0;i<frames;i++){
      let row=0
      for(let j=0;j<m;j++){
        let v=0
        for(let l=gap?-1:0;l<=(gap?1:0);l++,row+=n){
          const from=(i+l*gap)*n
          if(from<0||from>=x.length)continue
          for(let k=0;k<n;k++)v+=x[from+k]*w[row+k]
        }
        result[at++]=v
      }
    }
    return result
  }
}
function bytes(raw:string){
  const decoded=atob(raw)
  return Uint8Array.from(decoded,c=>c.charCodeAt(0))
}
function makeSIMD(raw:string,digest:string):Mul|null{
  try{
    if(typeof WebAssembly!=='object')return null
    const code=bytes(raw)
    if(checksum(code)!==digest)return null
    const {arena,memory,dot}=new WebAssembly.Instance(new WebAssembly.Module(code)).exports as {
      arena:()=>number,memory:WebAssembly.Memory,dot:(t:number,n:number,m:number,d:number)=>void
    }
    const start=arena()
    const scratch=new Int8Array(memory.buffer,start,256*1024)
    return (x,{w,input:n,output:m,gap})=>{
      const end=x.length+w.length,frames=x.length/n
      if(end+frames*m*4>scratch.length||n%8||!Number.isInteger(frames))throw Error('Invalid activity matrix')
      scratch.set(x)
      scratch.set(w,x.length)
      dot(frames,n,m,gap)
      return new Int32Array(memory.buffer,start+end,frames*m)
    }
  }catch{return null}
}
export function timbreLayout(group:number,line:number,gaps:number[],delays:number[]){
  const body=(prefix:string,n:number,m:number,d:number[],k:number)=>[
    {name:prefix+'.enter',input:n,output:m,gap:0},
    ...d.map((gap,i)=>({name:prefix+'.stack.'+i+'.unit',input:m,output:m,gap})),
    {name:prefix+'.emit',input:m,output:k,gap:0}]
  return [body('group',GLOBAL+LOCAL,group,gaps,MIX),body('channel',LOCAL+group,line,delays,SLOT)]
}
export function timbreHash({version,group,line,gaps,delays,data,kernel}:Omit<TimbreFile,'digest'|'program'>){
  return checksum(new TextEncoder().encode(JSON.stringify([version,group,line,gaps,delays,data,kernel])))
}
export function readTimbre(model:TimbreFile,scalar=false){
  const {version,group,line,gaps,delays}=model
  const halo=[...gaps,...delays].reduce((v,d)=>v+d,0)
  if(version!==1||!((group===24&&line===16)||(group===48&&line===32))||
    gaps.length>6||delays.length>3||halo>40||[...gaps,...delays].some(x=>!Number.isInteger(x)||x<=0)||
    model.data.length>138000||model.program.length>76000||timbreHash(model)!==model.digest)throw Error('Invalid timbre model')
  const b=bytes(model.data),view=new DataView(b.buffer)
  let pos=0
  const parts=timbreLayout(group,line,gaps,delays).map(spec=>spec.map(({input,output,gap}):Matrix=>{
    const width=input*output*(gap?3:1)
    const w=new Int8Array(b.buffer,pos,width)
    pos+=width
    const number=()=>{
      const v=view.getFloat32(pos,true);pos+=4
      if(!Number.isFinite(v))throw Error('Invalid activity parameters')
      return v
    }
    const scale=Float32Array.from({length:output},number)
    const bias=Float32Array.from({length:output},number)
    if(scale.some(s=>s<=0||s>1))throw Error('Invalid quantization')
    return {input,output,gap,w,scale,bias}
  }))
  if(pos!==b.byteLength)throw Error('Invalid activity extent')
  const simd=scalar?null:makeSIMD(model.program,model.kernel)
  return {halo,group,parts,simd:!!simd,mul:simd??makeScalar()}
}
export type TimbreModel=ReturnType<typeof readTimbre>

// Inference scratch scales with tile size, independently of song length.
// The halo includes both residual stacks. There is NO padding between
// tiles. Actual document edges get the same zero padding as training.
export function* timbreSteps(raw:Int8Array,model:TimbreModel,tile=TILE){
  const n=raw.length/COLOR
  if(!Number.isInteger(n)||!Number.isInteger(tile)||tile<1||tile>TILE)throw Error('Invalid activity input')
  const {mul,parts,halo,group}=model
  const length=Math.min(n,tile+2*halo)
  const input=new Int8Array(length*(GLOBAL+LOCAL))
  const hidden=new Int8Array(length*group)
  const active=new Int8Array(length*group)
  const pool=new Int16Array(LOCAL)
  const out=new Uint8Array(READOUT*n)
  // 127 input units, 32 hidden units, 255 posterior units. Quantize
  // once after each full dot product, never inside a reduction.
  function body(mats:Matrix[],dest:Int8Array,start:number,count:number,first:number,end:number,column:number){
    let x:Int8Array=input.subarray(0,count*mats[0].input)
    for(let d=0;d<mats.length;d++){
      const mat=mats[d],m=mat.output
      const total=mul(x,mat)
      if(d===mats.length-1){
        for(let i=first;i<end;i++){
          const to=i*READOUT+column,from=(i-start)*m
          for(let c=0;c<m;c++){
            const v=total[from+c]*mat.scale[c]+mat.bias[c]
            out[to+c]=Math.round(255/(1+Math.exp(-v)))
          }
        }
      }else{
        const y=dest.subarray(0,count*m)
        let i=0
        while(i<y.length){
          for(let c=0;c<m;c++,i++){
            const v=total[i]*mat.scale[c]+mat.bias[c]
            const value=Math.floor(v*32+.5)+(mat.gap?x[i]:0)
            y[i]=value>127?127:value>0?value:0
          }
        }
        x=y
      }
    }
  }
  for(let first=0;first<n;first+=tile){
    yield first/n
    const end=Math.min(n,first+tile)
    const start=Math.max(0,first-halo),count=Math.min(n,end+halo)-start
    for(let i=0;i<count;i++){
      const src=(i+start)*COLOR,dst=i*(GLOBAL+LOCAL)
      input.set(raw.subarray(src,src+GLOBAL),dst)
      let voices=0
      pool.fill(0)
      for(let j=0;j<SOURCES;j++){
        const f=src+GLOBAL+j*LOCAL
        if(raw[f+16]<=0)continue
        voices++
        for(let k=0;k<LOCAL;k++)pool[k]+=raw[f+k]
      }
      for(let k=0;k<LOCAL;k++)input[dst+GLOBAL+k]=voices?Math.floor(pool[k]/voices+.5):0
    }
    body(parts[0],hidden,start,count,first,end,0)
    for(let s=0;s<SOURCES;s++){
      for(let t=0;t<count;t++){
        const src=(start+t)*COLOR+GLOBAL+s*LOCAL,dst=t*(LOCAL+group)
        input.set(raw.subarray(src,src+LOCAL),dst)
        input.set(hidden.subarray(t*group,(t+1)*group),dst+LOCAL)
      }
      body(parts[1],active,start,count,first,end,MIX+s*SLOT)
    }
  }
  return out
}
