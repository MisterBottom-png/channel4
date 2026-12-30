import * as T from 'three'
import { smooth } from '../math.ts'
import type { Ride } from '../physics.ts'
import { crestCue, placeBeacon } from './beacon.ts'
import type { Ocean, View } from './ocean.ts'
import { cast } from './rider.ts'
import pin from '../shaders/beacon.frag?raw'
import wings from '../shaders/plumes.vert?raw'
import plumage from '../shaders/plumes.frag?raw'

/** Geometry attached to the live lip, independent of the musical light
 * front. Missing the release still plays the music, but never opens wings. */
export function flightState(r:Ride,reduced:boolean){
  if(reduced)return 0
  if(r.lifting)return smooth(0,.37,r.air)
  return 1-smooth(0,.73,r.time-r.lastLiftLand)
}

function feathers(){
  const vertices:number[]=[],idx:number[]=[]
  // Two banks of long flight feathers, each with a separate musical voice.
  // The parametric surface curves out of the side plane into the scene.
  for(let bank=0;bank<2;bank++)for(let layer=0;layer<7;layer++){
    const start=vertices.length/3,step=34
    for(let i=0;i<=step;i++){
      const n=start+i*2
      vertices.push(i/step,-1,layer+7*bank, i/step,1,layer+7*bank)
      if(i<step)idx.push(n,n+1,n+3,n,n+3,n+2)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(idx)
  return geo
}

export class Liftoff {
  group=new T.Group()
  private marker:T.Mesh
  private box={value:new T.Vector4()}
  private sign={value:new T.Vector4()}
  private point=new T.Vector3()
  private wing:T.Mesh
  private color={value:new T.Color()}
  private spread={value:0}
  private style={value:0}
  private ocean:Ocean
  constructor(ocean:Ocean){
    this.ocean=ocean
    const base={depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true}
    this.marker=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      ...base,depthTest:false,uniforms:{box:this.box,signData:this.sign},vertexShader:`
        uniform vec4 box;
        varying vec2 p;
        void main(){
          p=vec2(3.2,3.8)*position.xy-vec2(0.,.5);
          gl_Position=vec4(box.xy+p*box.zw,0.,1.);
        }`,fragmentShader:pin
    }))
    this.marker.frustumCulled=false
    this.marker.renderOrder=12
    this.wing=new T.Mesh(feathers(),new T.ShaderMaterial({
      ...base,uniforms:{...ocean.uniforms,plumeColor:this.color,spread:this.spread,style:this.style},
      vertexShader:wings,fragmentShader:plumage
    }))
    this.wing.frustumCulled=false
    this.wing.renderOrder=4
    this.group.add(this.marker,this.wing)
  }

  update(r:Ride,v:View,index:number,size:number,camera:T.PerspectiveCamera,helmet:T.Object3D){
    const u=this.ocean.uniforms
    const cue=crestCue(r)
    this.marker.visible=false
    if(cue&&cue.phase!=='early'){
      const peak=r.course.arc(cue.peak.arc),slope=r.course.arc(cue.peak.arc-1)
      const x=(peak.x-r.x)*r.waveScale
      u.ramp.value.set(x,slope.dx*r.waveScale,cue.strength,cue.charge)
      const w=v.width/v.worldPerPixel,h=v.height/v.worldPerPixel
      const pt=this.point.set(x,peak.y*v.vertical,0).project(camera)
      const cx=(1+pt.x)*w*.5,cy=(1-pt.y)*h*.5
      helmet.getWorldPosition(pt).project(camera)
      const pos=placeBeacon(w,h,cx,cy,(1+pt.x)*w*.5,(1-pt.y)*h*.5,size/v.worldPerPixel)
      this.marker.visible=pos.alpha>0
      this.box.value.set(2*pos.x/w-1,1-2*pos.y/h,2*pos.radius/w,2*pos.radius/h)
      this.sign.value.set(cue.phase==='ready'?2:cue.phase==='release'?1:0,cue.fill,
        pos.stem,cue.strength*pos.alpha)
    }else u.ramp.value.set(0,0,0,0)
    this.wing.visible=!v.reduced&&r.lifting
    if(this.wing.visible){
      this.style.value=index
      this.color.value.set(cast[index].trail).convertLinearToSRGB()
      const unfurl=smooth(.08,.57,r.air)*smooth(.12,3.1,r.height)
      this.spread.value=unfurl*(1-.46*smooth(.0,1,-r.vy/19))
      // Separate pivots place the plume behind the shoulders, clear of the
      // board as it rotates. The lower bank trails back through the turn.
      this.wing.position.set(-.42*size,r.y*v.vertical+1.48*size,-.47)
      this.wing.rotation.z=.38*Math.atan(Math.tan(r.angle)*v.vertical/r.waveScale)
      this.wing.scale.setScalar(size)
    }
  }
}
