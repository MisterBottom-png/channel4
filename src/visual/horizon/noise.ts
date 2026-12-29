import * as T from 'three'
import { clamp, randomStream } from '../../math.ts'

/** Tileable density field. Four octaves are interpolated on the CPU once
 * so each step through a cloud needs one hardware trilinear lookup. */
function density(size:number){
  const count=size**3
  const result=new Float32Array(count)
  const rand=randomStream(0x71b05c)
  const f=new Float32Array(size)
  const lo=new Uint16Array(size),hi=new Uint16Array(size)
  for(const [cells,weight] of [[4,.53],[8,.267],[16,.135],[32,.068]]){
    const points=Float32Array.from({length:cells**3},()=>rand()-.5)
    for(let i=0;i<size;i++){
      const n=i*cells/size
      lo[i]=Math.floor(n)
      hi[i]=(lo[i]+1)%cells
      const t=n-lo[i]
      f[i]=t*t*(3-2*t)
    }
    // Interpolate z and y at lattice resolution. The final row is the
    // only loop at full resolution, even on a four-cell octave.
    const plane=new Float32Array(cells*cells)
    const row=new Float32Array(cells)
    let p=0
    for(let z=0;z<size;z++){
      const length=cells*cells,start=lo[z]*length,end=hi[z]*length
      for(let j=0;j<length;j++)plane[j]=(1-f[z])*points[start+j]+f[z]*points[end+j]
      for(let y=0;y<size;y++){
        const a=lo[y]*cells,b=hi[y]*cells
        for(let i=0;i<cells;i++)row[i]=((1-f[y])*plane[a+i]+f[y]*plane[b+i])*weight
        for(let x=0;x<size;x++)result[p++]+=(1-f[x])*row[lo[x]]+f[x]*row[hi[x]]
      }
    }
  }
  const bytes=new Uint8Array(count)
  for(let i=0;i<count;i++)bytes[i]=Math.round(255*clamp(.5+1.23*result[i]))
  return bytes
}

let field:T.Data3DTexture|undefined
export function cloudVolume(){
  if(!field){
    const size=64
    field=new T.Data3DTexture(density(size),size,size,size)
    field.format=T.RedFormat
    field.magFilter=field.minFilter=T.LinearFilter
    field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
    field.unpackAlignment=1
    field.needsUpdate=true
  }
  return field
}
