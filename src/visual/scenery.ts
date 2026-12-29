import * as T from 'three'
import { lerp, randomStream, smooth } from '../math.ts'
import { weather, type Source } from './weather.ts'
import { coastline, footings } from './shore.ts'
import { routeFor } from './route.ts'
import type { Ocean, View } from './ocean.ts'
import type { Ride } from '../physics.ts'
import { aerie, mountainTile, outcrop, relic, shoreIsland } from './landforms.ts'
import { worldFor } from './world.ts'
import mist from '../shaders/mist.glsl?raw'
import lighting from '../shaders/light.glsl?raw'
import resonance from '../shaders/resonance.glsl?raw'
import rockVertex from '../shaders/basalt.vert?raw'
import rockFragment from '../shaders/basalt.frag?raw'

type Land={mesh:T.Mesh;span:number;absolute:number;phase:number;air:boolean;y:number;
  tilt:number;arrival:number;scale:number;rotor:boolean;weight:number}

/** Every site has one position for the whole recording, including the
 * margins visible ahead of and behind the ride. Only the camera travels. */
export class Scenery {
  group=new T.Group()
  private stones:Land[]=[]
  private material:T.ShaderMaterial
  private atmosphere:ReturnType<typeof weather>
  constructor(ocean:Ocean,r:Ride) {
    const world=worldFor(r.chart)
    const route=routeFor(r.chart,r.course)
    const rand=randomStream(world.seed^0x487b71d)
    const seed=()=>Math.floor(rand()*0x100000000)
    const mat=this.material=new T.ShaderMaterial({
      vertexShader:resonance+rockVertex,fragmentShader:lighting+mist+rockFragment,uniforms:ocean.uniforms,side:T.DoubleSide
    })
    Object.assign(mat.defaultAttributeValues,{fold:[0,0,0],fixedBase:[0]})
    const add=(geo:T.BufferGeometry,x:number,y:number,z:number,scale:number,span:number,air=false,arrival=-1,rotor=false,weight=0)=>{
      if(!air&&!geo.userData.padded)footings(geo)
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
        tilt:.51*(rand()-.5),scale,arrival,rotor,weight})
      return mesh
    }
    for(const far of [false,true]){
      const {span,left}=route.ranges[far?2:1]
      const count=Math.ceil(span/(far?193:132))
      const width=span/count
      for(let j=0;j<count;j++){
        add(mountainTile(j,width,count,far,world,route),width*(j+.5)-left,0,far?-348:-194,1,span)
      }
    }
    const span=route.ranges[0].span
    const habitats=world.passages.map((p,i)=>({x:route.sections[i].start,...p}))
    const sources:Source[]=[]
    const specimensBySeed=new Map<number,T.BufferGeometry>()
    for(const site of route.sites){
      const {seed:shape,coast,variant,layer,depth,x,scale,altitude}=site
      const air=layer==='air'
      const rock=layer==='stacks'||layer==='foreshore'
      let geo=specimensBySeed.get(shape)
      if(!geo){
        geo=rock?outcrop(shape,layer==='foreshore',variant):air?(variant===3?relic(shape,coast):aerie(shape,variant)):shoreIsland(shape,coast,variant,layer==='offshore')
        specimensBySeed.set(shape,geo)
      }
      const mesh=add(geo,x,altitude,-depth,scale,span,air,-1,air&&variant===3&&coast==='city')
      if(!air){
        mesh.scale.x*=site.breadth
        mesh.scale.y*=site.height
        mesh.rotation.y=site.yaw
        if(!rock)sources.push({mesh,coast,span,vent:coast==='caldera'&&variant%3===0})
      }
    }
    this.atmosphere=weather(world,sources,ocean)
    this.group.add(this.atmosphere)
    ocean.setShore(coastline(this.stones,route.ranges))
    // Each strong arrival owns an object and a fixed origin for the wave
    // of light. Lesser section boundaries can still carry a quiet relic.
    for(const [i,p] of habitats.entries()){
      if(!i)continue
      const mark=route.landmarks.find(q=>q.section===i)
      if(mark){
        const {coast,seed:shape,x,y,depth,time,drive}=mark
        add(relic(shape,coast),x,y,-depth,1.9+1.06*drive,Infinity,true,time,
          coast==='city'||coast==='arches',drive)
      }else if(p.blend>.39&&!route.sites.some(q=>q.layer==='air'&&Math.abs(q.crossing-p.x)<58)){
        const z=-54-47*rand()
        add(relic(seed(),p.habitat),p.x+9-.39*z,8.1+(.067+.044*p.level)*(24-z),z,1.44,
          Infinity,true,-1,p.habitat==='city'||p.habitat==='arches')
      }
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
    const dance=v.reduced?0:1
    for(const stone of this.stones) {
      const {mesh,phase,air,absolute,arrival}=stone
      const ref=offset-Math.tan(yaw)*mesh.position.z
      const x=absolute-r.worldX
      mesh.position.x=x
      if(air){
        mesh.visible=Math.abs(mesh.position.x-ref)<Math.max(v.width*2.7,66-3.1*mesh.position.z)
        if(!mesh.visible)continue
        const elapsed=t-arrival
        const revealed=arrival<0||v.reduced?1:smooth(-.62,0,elapsed)
        const rise=stone.weight*(1-revealed)
        const reveal=arrival<0?0:revealed*(1-smooth(.23,3.8,elapsed))*stone.weight
        const audio=this.material.uniforms
        const local=audio.coastalBands.value[Math.floor(-mesh.position.z*2.35+.5)%16]
        mesh.position.y=stone.y-7.9*rise+(.57*Math.sin(.63*t+phase)+reveal*1.14+
          .88*audio.coastalPhrase.value+.64*local)*dance
        mesh.rotation.y=stone.tilt+.39*Math.sin(.284*t+phase)*dance+1.23*rise
        mesh.rotation.z=stone.rotor?phase+.14*t*dance+reveal*.71*dance:.057*Math.sin(t*.619+phase)*dance
        mesh.scale.setScalar(stone.scale*(1-.82*rise)*lerp(1,1.15+v.pulse*.04,reveal*dance))
      }
    }
  }
}
