import * as T from 'three'
import { lerp, randomStream, smooth } from '../math.ts'
import { weather, type Source } from './weather.ts'
import { coastBands, coastline } from './shore.ts'
import type { Ocean, View } from './ocean.ts'
import type { Ride } from '../physics.ts'
import { aerie, mountainTile, relic, shoreIsland } from './landforms.ts'
import { worldFor, type Coast } from './world.ts'
import lighting from '../shaders/light.glsl?raw'
import resonance from '../shaders/resonance.glsl?raw'
import rockVertex from '../shaders/basalt.vert?raw'
import rockFragment from '../shaders/basalt.frag?raw'

type Land={mesh:T.Mesh;span:number;absolute:number;phase:number;air:boolean;y:number;
  tilt:number;arrival:number;scale:number;rotor:boolean}

/** Independent coast bands share the same world clock, with different
 * circumferences. A landmark generated at a musical event has exactly one
 * crossing, even if a long track takes us around the archipelago again. */
export class Scenery {
  group=new T.Group()
  private stones:Land[]=[]
  private material:T.ShaderMaterial
  private atmosphere:ReturnType<typeof weather>
  constructor(ocean:Ocean,r:Ride) {
    const world=worldFor(r.chart)
    const rand=randomStream(world.seed^0x487b71d)
    const seed=()=>Math.floor(rand()*0x100000000)
    const mat=this.material=new T.ShaderMaterial({
      vertexShader:resonance+rockVertex,fragmentShader:lighting+rockFragment,uniforms:ocean.uniforms,side:T.DoubleSide
    })
    Object.assign(mat.defaultAttributeValues,{fold:[0,0,0]})
    const add=(geo:T.BufferGeometry,x:number,y:number,z:number,scale:number,span:number,air=false,arrival=-1,rotor=false)=>{
      if(!air&&z>-152){
        // Extend footings below low water. Coast distances, shadows and
        // visible cliffs are calculated from exactly the same geometry.
        const position=geo.getAttribute('position')
        for(let i=0;i<position.count;i++){
          const y=position.getY(i)
          if(y<-.21)position.setY(i,y-1.65)
        }
        geo.computeVertexNormals()
        geo.computeBoundingSphere()
      }
      if(geo.boundingSphere&&!geo.userData.padded){
        geo.boundingSphere.radius*=z< -175?1.09:1.35
        geo.userData.padded=true
      }
      const mesh=new T.Mesh(geo,mat)
      mesh.position.set(x,y,z)
      mesh.scale.setScalar(scale)
      if(z>-152)mesh.layers.enable(3)
      this.group.add(mesh)
      this.stones.push({mesh,absolute:x,span,phase:rand()*43,air,y,
        tilt:.51*(rand()-.5),scale,arrival,rotor})
      return mesh
    }
    for(const far of [false,true]){
      const count=far?19:20
      const span=coastBands[far?2:1].span,width=span/count
      for(let j=0;j<count;j++){
        add(mountainTile(j,width,count,far,world),width*(j+(far?.31:.58)),0,far?-348:-194,1,span)
      }
    }
    const span=coastBands[0].span
    const length=r.course.worldPosition(r.chart.duration)
    const habitats=world.passages.map(p=>({x:r.course.worldPosition(p.start),...p}))
    const terrainAt=(x:number):Coast=>{
      const at=x%length
      let k=0
      while(k+1<habitats.length&&habitats[k+1].x<at)k++
      const part=habitats[k]
      return rand()<part.blend*.73?part.habitat:world.coast
    }
    const sources:Source[]=[]
    let lastPortal=-999, lastVolcano=-999, previous:Coast|undefined
    for(const near of [false,true]){
      const count=near?15+Math.round(6*world.signature.rhythm):24+Math.round(6*world.signature.heat)
      for(let i=0;i<count;i++){
        const px=(i+(near?.48:.12)+(rand()-.5)*.51)*span/count
        const z=near?-24-rand()*18:-64-rand()*44
        let key=terrainAt(px)
        const size=near?.57+.41*rand():.92+rand()*.83
        let variant=Math.floor(rand()*31)
        const gap=(anchor:number)=>Math.abs(px-anchor)
        if(previous===key&&rand()<.4)key=world.order[1+Math.floor(rand()*2)]
        if(key==='arches'&&variant%4===0){
          if(near||gap(lastPortal)<332)variant+=1
          else lastPortal=px
        }
        if(key==='city'){
          if(!near&&gap(lastPortal)>276){variant=4;lastPortal=px}
          else variant=3
        }
        if(key==='caldera'){
          if(!near&&gap(lastVolcano)>193){variant=3;lastVolcano=px}
          else variant=1
        }
        const mesh=add(shoreIsland(seed(),key,variant,!near),px,0,z,size,span)
        sources.push({mesh,coast:key,span,vent:key==='caldera'&&variant%3===0})
        previous=key
        mesh.scale.y*=.82+.31*rand()
        mesh.rotation.y=.56*(rand()-.45)
      }
    }
    this.atmosphere=weather(world,sources,ocean)
    this.group.add(this.atmosphere)
    ocean.setShore(coastline(this.stones))
    // High altitudes have their own route. Changing the ocean current does
    // not cause a pop at a section boundary, or reset already visible islands.
    const count=15+Math.round(8*world.signature.voice)
    for(let i=0;i<count;i++) {
      const px=(i+rand()*.65)*2393/count
      const z=-(i%3===0?43+rand()*22:79+rand()*83)
      const y=7.1+(.05+.107*rand())*(24-z)
      const size=i%3===0?.73+.54*rand():.96+rand()*1.23
      const kind=terrainAt(px)
      const special=rand()<(kind==='arches'||kind==='city'?.11:.53)
      const shape=special?relic(seed(),kind):aerie(seed(),Math.floor(rand()*3))
      add(shape,px,y,z,size,2393,true,-1,special&&kind==='city')
    }
    // A rotating ruin, flowering island or lantern formation approaches on
    // the build and crosses the field on a section change. Reuse geometries
    // for long tracks. Most stages are outside the frustum on every frame.
    const specimens=new Map<Coast,T.BufferGeometry>()
    for(const [i,p] of habitats.entries()){
      if(!i)continue
      const kind=p.launch?world.coast:p.habitat
      let geo=specimens.get(kind)
      if(!geo){geo=relic(seed(),kind);specimens.set(kind,geo)}
      const z=-50-48*rand()
      add(geo,p.x+11-.47*z,7.3+(.062+.061*p.level)*(24-z),z,p.launch?2.23:1.55,
        Infinity,true,p.start,kind==='city'||kind==='arches')
    }
  }
  dispose(){
    this.group.removeFromParent()
    const buffers=new Set(this.stones.map(s=>s.mesh.geometry))
    for(const geometry of buffers)geometry.dispose()
    this.material.dispose()
    this.atmosphere.geometry.dispose()
    this.atmosphere.material.dispose()
    this.stones.length=0
    this.group.clear()
  }
  update(r:Ride,v:View) {
    const {time:t,offset,yaw}=v
    const dance=v.reduced?.12:1
    for(const stone of this.stones) {
      const {mesh,span,phase,air,absolute,arrival}=stone
      const ref=offset-Math.tan(yaw)*mesh.position.z
      const x=absolute-r.worldX
      mesh.position.x=Number.isFinite(span)?x-span*Math.floor((x-ref)/span+.5):x
      if(air){
        mesh.visible=Math.abs(mesh.position.x-ref)<Math.max(v.width*2.7,66-3.1*mesh.position.z)
        if(!mesh.visible)continue
        const elapsed=t-arrival
        const reveal=arrival<0?0:smooth(-3.1,.12,elapsed)*(1-smooth(.2,4.1,elapsed))
        const audio=this.material.uniforms
        const local=audio.coastalBands.value[Math.floor(-mesh.position.z*2.35+.5)%16]
        mesh.position.y=stone.y+(.57*Math.sin(.63*t+phase)+reveal*3.86+
          .88*audio.coastalPhrase.value+.64*local)*dance
        mesh.rotation.y=stone.tilt+.39*Math.sin(.284*t+phase)*dance
        mesh.rotation.z=stone.rotor?phase+.14*t*dance+reveal*1.04*dance:.057*Math.sin(t*.619+phase)
        mesh.scale.setScalar(stone.scale*lerp(1,1.18+v.pulse*.04,reveal*dance))
      }
    }
  }
}
