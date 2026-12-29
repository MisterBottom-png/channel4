import * as T from 'three'
import { randomStream } from '../math.ts'
import { coastBands, coastline } from './shore.ts'
import type { Ocean, View } from './ocean.ts'
import type { Ride } from '../physics.ts'
import { aerie, mountainTile, port } from './landforms.ts'
import lighting from '../shaders/light.glsl?raw'
import rockVertex from '../shaders/basalt.vert?raw'
import rockFragment from '../shaders/basalt.frag?raw'

type Land={mesh:T.Mesh;span:number;absolute:number;phase:number;air:boolean;y:number}

/** Everything travels in the same world coordinate system. The camera, not an
 * arbitrary scroll speed, produces the parallax. Recycle behind the frustum. */
export class Scenery {
  group=new T.Group()
  private stones:Land[]=[]
  constructor(ocean:Ocean) {
    const rand=randomStream(94737)
    const mat=new T.ShaderMaterial({
      vertexShader:rockVertex,fragmentShader:lighting+rockFragment,uniforms:ocean.uniforms,side:T.DoubleSide
    })
    const add=(geo:T.BufferGeometry,x:number,y:number,z:number,scale:number,span:number,air=false)=>{
      if(!air&&z>-152){
        // Extend the permanent footings here so the coast, shadows and
        // visible cliffs are all calculated from exactly the same geometry.
        const position=geo.getAttribute('position'),kind=geo.getAttribute('materialId')
        for(let i=0;i<position.count;i++){
          const y=position.getY(i)
          if(kind.getX(i)<4.5&&y<-.21)position.setY(i,y-1.65)
        }
        geo.computeVertexNormals()
        geo.computeBoundingSphere()
      }
      const mesh=new T.Mesh(geo,mat)
      mesh.position.set(x,y,z)
      mesh.scale.setScalar(scale)
      if(z>-152)mesh.layers.enable(3)
      this.group.add(mesh)
      this.stones.push({mesh,absolute:x,span,phase:rand()*43,air,y})
      return mesh
    }
    for(const far of [false,true]){
      const count=far?12:10
      const span=coastBands[far?2:1].span,width=span/count
      for(let j=0;j<count;j++){
        add(mountainTile(j,width,count,far),width*(j+(far?.31:.58)),0,far?-348:-194,1,span)
      }
    }
    for(let i=0;i<13;i++) {
      const px=i*68-18+rand()*15
      const z=-54-rand()*64
      const mesh=add(port(4810+i*41,i%4),px,0,z,1.27+rand()*.81,884)
      mesh.scale.y*=.95+.27*rand()
      mesh.rotation.y=.432*(rand()-.41)
    }
    for(let i=0;i<9;i++){
      const mesh=add(port(9331+i*31,(i+2)%4),i*884/9+21+rand()*26,0,-19.58-19.51*rand(),.75+rand()*.45,884)
      mesh.rotation.y=.521*(rand()-.5)
    }
    const coast=coastline(this.stones)
    ocean.setShore(coast)
    for(let i=0;i<13;i++) {
      const z=i%3===0?-33-rand()*25:-74-rand()*71
      const y=8.28+(.048+.084*rand())*(24-z)
      const size=i%3===0?1.09:1.04+rand()*1.14
      add(aerie(1721+i*47,i%3),i*87+16+(rand()-.64)*25,y,z,size,1131,true)
    }
  }
  update(r:Ride,v:View) {
    const {time:t,offset,yaw}=v
    for(const stone of this.stones) {
      const {mesh,span,phase,air,absolute}=stone
      const ref=offset-Math.tan(yaw)*mesh.position.z
      const x=absolute-r.worldX
      mesh.position.x=x-span*Math.floor((x-ref)/span+.5)
      if(air){
        mesh.position.y=stone.y+.47*Math.sin(.63*t+phase)
        mesh.rotation.y=.318*Math.sin(.193*t+phase)
      }
    }
  }
}
