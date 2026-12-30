import * as T from 'three'
import { Backdrop } from './horizon/backdrop.ts'
import { settings } from './horizon/journey.ts'
import { weather, type Source } from './weather.ts'
import { coastline, footings } from './shore.ts'
import { routeFor } from './route.ts'
import type { Ocean, View } from './ocean.ts'
import type { Ride } from '../physics.ts'
import { fallsIsland, mountainTile, outcrop, shoreIsland } from './landforms.ts'
import { worldFor } from './world.ts'
import mist from '../shaders/mist.glsl?raw'
import lighting from '../shaders/light.glsl?raw'
import resonance from '../shaders/resonance.glsl?raw'
import rockVertex from '../shaders/basalt.vert?raw'
import rockFragment from '../shaders/basalt.frag?raw'

type Land={mesh:T.Mesh;span:number;absolute:number;air:false;scale:number}

/** Every site has one position for the whole recording, including the
 * margins visible ahead of and behind the ride. Only the camera travels. */
export class Scenery {
  group=new T.Group()
  private stones:Land[]=[]
  private material:T.ShaderMaterial
  private backdrop:Backdrop
  private atmosphere:ReturnType<typeof weather>
  constructor(ocean:Ocean,r:Ride) {
    const world=worldFor(r.chart)
    const route=routeFor(r.chart,r.course)
    const mat=this.material=new T.ShaderMaterial({
      vertexShader:resonance+rockVertex,fragmentShader:lighting+mist+rockFragment,uniforms:ocean.uniforms,side:T.DoubleSide
    })
    Object.assign(mat.defaultAttributeValues,{fold:[0,0,0],fixedBase:[0]})
    const add=(geo:T.BufferGeometry,x:number,y:number,z:number,scale:number,span:number)=>{
      if(!geo.userData.padded)footings(geo)
      if(geo.boundingSphere&&!geo.userData.padded){
        geo.boundingSphere.radius*=z< -175?1.09:1.35
        geo.userData.padded=true
      }
      const mesh=new T.Mesh(geo,mat)
      mesh.position.set(x,y,z)
      mesh.scale.setScalar(scale)
      if(z>-152)mesh.layers.enable(3)
      this.group.add(mesh)
      this.stones.push({mesh,absolute:x,span,air:false,scale})
      return mesh
    }
    for(const far of [false,true]){
      const {span,left}=route.ranges[far?2:1]
      const count=Math.ceil(span/(far?193:132))
      const width=span/count
      for(let j=0;j<count;j++){
        const ridge=add(mountainTile(j,width,count,far,world,route),width*(j+.5)-left,0,far?-348:-194,1,span)
        ridge.scale.y=settings[world.coast].foothill*(far?1.08:.93)
      }
    }
    const span=route.ranges[0].span
    const sources:Source[]=[]
    const specimensBySeed=new Map<number,T.BufferGeometry>()
    for(const site of route.sites){
      const {seed:shape,coast,variant,layer,depth,x,scale,altitude}=site
      const rock=layer==='stacks'||layer==='foreshore'
      let geo=specimensBySeed.get(shape)
      if(!geo){
        geo=rock?outcrop(shape,layer==='foreshore',variant):site.headland?
          fallsIsland(shape,coast,site.headland):shoreIsland(shape,coast,variant,layer==='offshore')
        specimensBySeed.set(shape,geo)
      }
      const mesh=add(geo,x,altitude,-depth,scale,span)
      mesh.scale.x*=site.breadth
      mesh.scale.y*=site.height
      mesh.rotation.y=site.yaw
      this.stones[this.stones.length-1].scale=mesh.scale.x
      if(!rock)sources.push({mesh,coast,span,vent:!site.headland&&coast==='caldera'&&variant%3===0})
    }
    this.atmosphere=weather(world,sources,ocean)
    this.backdrop=new Backdrop(ocean,world)
    this.group.add(this.atmosphere,this.backdrop.group)
    ocean.setShore(coastline(this.stones,route.ranges))
  }
  dispose(){
    this.group.removeFromParent()
    const buffers=new Set(this.stones.map(s=>s.mesh.geometry))
    for(const geometry of buffers)geometry.dispose()
    this.material.dispose()
    this.atmosphere.geometry.dispose()
    this.atmosphere.material.dispose()
    this.backdrop.dispose()
    this.stones.length=0
    this.group.clear()
  }
  update(r:Ride,frame:View) {
    this.backdrop.update(frame)
    // Match shoreAt() exactly. At long range the parallax gain tapers off
    // around the centre of each band, keeping the skyline stable on boosts.
    for(const stone of this.stones){
      const {mesh,absolute}=stone
      const depth=-mesh.position.z
      const weight=depth<155?1:depth<257?.35:.16
      const center=depth<155?24:depth<257?76:131
      const stretch=1+weight*(r.stretch-1)
      mesh.position.x=(absolute-r.routeX-center)*stretch+center
      mesh.scale.x=stone.scale*stretch
    }
  }
}
