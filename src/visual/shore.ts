import * as T from 'three'
import { clamp, randomStream } from '../math.ts'

/** One atlas holds the waterline in three depth ranges. Each strip wraps at
 * the same world distance as the meshes it came from. Its texels encode
 * signed distance (metres), the direction to open water and wave exposure. */
export const coastBands=[
  {span:1984,start:0,end:138},
  {span:2792,start:138,end:260},
  {span:3738,start:260,end:430},
]
const width=3840
export const datum=.09
const maxDist=12
const pad=42
export type Foothold={mesh:T.Mesh;span:number;air:boolean}
export type Jet={x:number;z:number;nx:number;nz:number;span:number;exposure:number}

function slice(geo:T.BufferGeometry,matrix:T.Matrix4,draw:(x:number,z:number,X:number,Z:number)=>void){
  const pos=geo.getAttribute('position')
  const points=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<pos.count;i+=3){
    let high=0
    for(let k=0;k<3;k++){
      const point=points[k].fromBufferAttribute(pos,i+k).applyMatrix4(matrix)
      if(point.y>=datum)high++
    }
    if(!high||high===3)continue
    let n=0
    for(let k=0;k<3;k++){
      const from=points[k],to=points[(k+1)%3]
      if((from.y<datum)===(to.y<datum))continue
      const t=(datum-from.y)/(to.y-from.y)
      ;(n++===0?a:b).lerpVectors(from,to,t)
    }
    if(n===2)draw(a.x,-a.z,b.x,-b.z)
  }
}

/** Rasterize the actual intersections with a horizontal plane. Flood from
 * both open ends, leaving dry, closed rock interiors. A chamfer transform
 * measures the closest exterior edge, including across the periodic seam. */
function strip(band:typeof coastBands[number],land:Foothold[],jets:Jet[]){
  const {span,start,end}=band
  const factor=width/span,w=width+2*pad,h=Math.round((end-start)*factor)
  const mask=new Uint8Array(w*h)
  const line=(x:number,z:number,X:number,Z:number)=>{
    const dx=(X-x)*factor,dz=(Z-z)*factor
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)*2.1))
    for(let j=0;j<=n;j++){
      const col=Math.floor(factor*x+dx*j/n)
      const row=Math.floor(factor*(z-start)+dz*j/n)
      if(row<1||row>=h-1)continue
      const u=col-width*Math.floor(col/width)
      mask[row*w+u+pad]=1
    }
  }
  for(const item of land){
    if(item.air||item.span!==span)continue
    item.mesh.updateMatrix()
    slice(item.mesh.geometry,item.mesh.matrix,line)
  }
  const queue=new Int32Array(w*h)
  let head=0,tail=0
  function visit(i:number){
    if(mask[i]===0){
      mask[i]=2
      queue[tail++]=i
    }
  }
  for(let x=pad;x<pad+width;x++){
    visit(x)
    visit((h-1)*w+x)
  }
  while(head<tail){
    const i=queue[head++],x=i%w
    visit(i+(x===pad?width-1:-1))
    visit(i+(x===pad+width-1?1-width:1))
    if(i>=w)visit(i-w)
    if(i<(h-1)*w)visit(i+w)
  }
  const d=new Float32Array(w*h).fill(factor*maxDist+1)
  for(let row=1;row<h-1;row++){
    const offset=row*w
    for(let x=0;x<pad;x++){
      mask[offset+x]=mask[offset+x+width]
      mask[offset+width+pad+x]=mask[offset+pad+x]
    }
    for(let x=1;x<w-1;x++){
      const i=offset+x
      if(mask[i]!==2&&(mask[i-1]===2||mask[i+1]===2||mask[i-w]===2||mask[i+w]===2))d[i]=0
    }
  }
  const diag=Math.SQRT2
  for(let i=w+1;i<w*(h-1)-1;i++){
    d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1,d[i-w-1]+diag,d[i-w+1]+diag)
  }
  for(let i=w*(h-1)-2;i>=w+1;i--){
    d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w-1]+diag,d[i+w+1]+diag)
  }
  for(let i=0;i<d.length;i++)d[i]*=(mask[i]===2?1:-1)/factor
  const bytes=new Uint8Array(width*h*4)
  const rng=randomStream(3716+span)
  const active=new Uint8Array(d.length)
  for(let y=0;y<h;y++)for(let x=0;x<width;x++){
    const i=y*w+x+pad,p=(y*width+x)*4
    bytes[p]=Math.round(255*clamp(.5+.5*d[i]/maxDist))
    if(Math.abs(d[i])>11.5||y<3||y+3>=h){bytes[p+1]=bytes[p+2]=128;continue}
    const gx=d[i+2]-d[i-2]+.5*(d[i+1]-d[i-1])
    const gz=d[i-2*w]-d[i+2*w]+.5*(d[i-w]-d[i+w])
    const den=Math.hypot(gx,gz)||1
    const nx=gx/den,nz=gz/den
    const exposure=clamp(.6+.31*nz-.2*nx,.16,1)
    bytes[p+1]=Math.round(127.5*(1+nx))
    bytes[p+2]=Math.round(127.5*(1+nz))
    bytes[p+3]=Math.round(255*exposure)
    if(d[i]<=0||d[i]>1.01/factor||active[i]||nz<-.72)continue
    // Do not seed spray in cracks between overlapping rocks.
    const clear=i+Math.round(nx*factor*1.6)-Math.round(nz*factor*1.6)*w
    if(d[clear]<.94||!Number.isFinite(d[clear]))continue
    const spacing=start===0?(start+y/factor<54?2:3):4
    const skip=Math.floor(spacing+rng()*1.7)
    for(let j=0;j<=skip;j++)active.fill(1,i+j*w-skip,i+j*w+skip+1)
    jets.push({x:(x+.5)/factor,z:-(start+(y+.5)/factor),nx,nz,exposure,span})
  }
  return {bytes,h}
}

export function coastline(land:Foothold[]){
  const jets:Jet[]=[]
  const strips=coastBands.map(band=>strip(band,land,jets))
  const height=strips.reduce((n,a)=>n+a.h,0)
  const bytes=new Uint8Array(width*height*4)
  let offset=0
  const ranges=strips.map(({bytes:src,h},i)=>{
    bytes.set(src,offset*width*4)
    const {span,start}=coastBands[i]
    const uv=new T.Vector4(span,start,offset/height,width/span/height)
    offset+=h
    return uv
  })
  const texture=new T.DataTexture(bytes,width,height,T.RGBAFormat)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.wrapS=T.RepeatWrapping
  texture.needsUpdate=true
  return {texture,ranges,jets,width,height,maxDist}
}
