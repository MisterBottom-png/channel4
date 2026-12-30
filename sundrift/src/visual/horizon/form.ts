import * as T from 'three'
import { lerp, TAU } from '../../math.ts'

export type P=[x:number,y:number,z:number]
export type Surface=(u:number,v:number)=>P
export type Path=(u:number)=>P
export type Radius=number|((u:number)=>number)
export const material={
  STONE:0, METAL:1, LAMP:2, BLOOM:3, LEAF:4, MAGMA:5, ICE:6, CITY:7, CLOTH:8, SHELL:9,
  PEARL:10, BARK:11, CRYSTAL:12, CABLE:13, EMBER:14, CANOPY:15, CORAL:16, RANGE:17
} as const
export const materials=Object.fromEntries(Object.entries(material).map(([name,value])=>['M_'+name,value.toFixed(1)]))

function normal(a:P,b:P):P {
  const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0]
  const d=1/(Math.hypot(x,y,z)||1)
  return [x*d,y*d,z*d]
}
export function line(a:P,b:P):Path{
  return u=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)]
}
export function arc(a:P,b:P,c:P):Path {
  return u=>{
    const f=1-u,l=f*f,m=2*f*u,r=u*u
    return [l*a[0]+m*b[0]+r*c[0],l*a[1]+m*b[1]+r*c[1],l*a[2]+m*b[2]+r*c[2]]
  }
}

/** All of a landmark's surfaces are batched into one indexed mesh. The
 * finish, UV and variation seed travel with the actual 3D vertices, so
 * details are stable in both the moving camera and the reflected scene. */
export class Form {
  private p:number[]=[]
  private mark:number[]=[]
  private indices:number[]=[]
  private lamps:number[]=[]
  private haloes:number[]=[]

  /** Real positions for shafts of light, vents and scattered petals. */
  light(center:P,size:number,phase:number,gain=1,moving=false) {
    this.lamps.push(...center)
    this.haloes.push(size,phase,gain,Number(moving))
  }

  radiance(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.lamps,3))
    geo.setAttribute('flare',new T.Float32BufferAttribute(this.haloes,4))
    return geo
  }
  grid(kind:number,nu:number,nv:number,fn:Surface,variation=0){
    const base=this.p.length/3
    for(let i=0;i<=nu;i++){
      const u=i/nu
      for(let j=0;j<=nv;j++){
        const v=j/nv
        const point=fn(u,v)
        this.p.push(point[0],point[1],point[2])
        this.mark.push(kind,u,v,variation)
        if(i===nu||j===nv)continue
        const a=base+i*(nv+1)+j,b=a+nv+1
        this.indices.push(a,b,a+1,b,b+1,a+1)
      }
    }
  }

  /** Parallel transport keeps a long curved tube from flipping its seam. */
  tube(kind:number,path:Path,radius:Radius,steps:number,sides=6,variation=0){
    let lateral:P=[0,0,1],vertical:P=[0,1,0],center:P=[0,0,0],size=0
    this.grid(kind,steps,sides,(u,v)=>{
      if(v===0){
        center=path(u)
        const a=path(Math.max(0,u-.001)),b=path(Math.min(1,u+.001))
        const dir:P=[b[0]-a[0],b[1]-a[1],b[2]-a[2]]
        if(u===0&&Math.abs(dir[2])>Math.hypot(dir[0],dir[1]))lateral=[1,0,0]
        vertical=normal(lateral,dir)
        lateral=normal(dir,vertical)
        size=typeof radius==='number'?radius:radius(u)
      }
      const x=size*Math.cos(TAU*v),y=size*Math.sin(TAU*v)
      return [center[0]+x*lateral[0]+y*vertical[0],
              center[1]+x*lateral[1]+y*vertical[1],
              center[2]+x*lateral[2]+y*vertical[2]]
    },variation)
  }

  orb(kind:number,p:P,r:P,variation=0,n=9,layers=6,tilt=0,rough=0){
    const c=Math.cos(tilt),s=Math.sin(tilt)
    this.grid(kind,layers,n,(u,v)=>{
      const h=Math.PI*u,a=TAU*v
      const ring=Math.sin(h)*(1+rough*(.61*Math.cos(3*a+17*variation+7*u)+.39*Math.sin(5*a+11*u)))
      const x=r[0]*ring*Math.cos(a),y=r[1]*Math.cos(h)
      return [p[0]+c*x-s*y,p[1]+s*x+c*y,p[2]+r[2]*ring*Math.sin(a)]
    },variation)
  }

  /** Multi-level circular section. Offset rings permit bent trunks, ice
   * spires, stepped terraces and anti-symmetric silhouettes. */
  stack(kind:number,rows:[x:number,y:number,z:number,rx:number,rz:number][],steps=8,variation=0,phase=0){
    this.grid(kind,rows.length-1,steps,(u,v)=>{
      const [x,y,z,rx,rz]=rows[Math.round(u*(rows.length-1))]
      return [x+rx*Math.cos(v*TAU+phase),y,z+rz*Math.sin(v*TAU+phase)]
    },variation)
  }

  finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geo.setAttribute('mark',new T.Float32BufferAttribute(this.mark,4))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
}
