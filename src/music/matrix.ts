/** Shared signed integer affine kernel. Consume results before the next
 * call. The fixed Wasm arena owns them until then. Both paths accumulate
 * signed byte products in exact integers. */
import {checksum} from './integrity.ts'
export interface Matrix {
  input:number
  output:number
  gap:number
  scale:Float32Array
  bias:Float32Array
  w:Int8Array
}
export type Mul=(x:Int8Array,m:Matrix)=>Int32Array
export function makeScalar():Mul{
  let result=new Int32Array(0)
  return (x,{input:n,output:m,gap,w})=>{
    const frames=x.length/n
    if(frames*m>result.length)result=new Int32Array(frames*m)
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
export function bytes(raw:string){
  const decoded=atob(raw)
  return Uint8Array.from(decoded,c=>c.charCodeAt(0))
}
export function makeSIMD(raw:string,digest:string):Mul|null{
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
