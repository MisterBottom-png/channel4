import * as T from 'three'
import { clamp, smooth } from '../math.ts'
import type { Ride } from '../physics.ts'
import { LIFT_EARLY, LIFT_LATE } from '../scoring.ts'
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
  private wing:T.Mesh
  private color={value:new T.Color()}
  private spread={value:0}
  private style={value:0}
  private ocean:Ocean
  constructor(ocean:Ocean){
    this.ocean=ocean
    const base={depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true}
    this.marker=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      ...base,uniforms:ocean.uniforms,vertexShader:`
        varying vec2 coord;
        void main(){
          coord=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,fragmentShader:pin
    }))
    this.marker.renderOrder=12
    this.wing=new T.Mesh(feathers(),new T.ShaderMaterial({
      ...base,uniforms:{...ocean.uniforms,plumeColor:this.color,spread:this.spread,style:this.style},
      vertexShader:wings,fragmentShader:plumage
    }))
    this.wing.frustumCulled=false
    this.wing.renderOrder=4
    this.group.add(this.marker,this.wing)
  }

  update(r:Ride,v:View,index:number,size:number){
    const u=this.ocean.uniforms
    const next=r.nextLift
    const left=next?next.time-r.time:Infinity
    const approach=next&&left<=next.time-next.from+.98&&left>=-LIFT_LATE
    const early=next&&!r.grounded&&r.lastJump>next.from
    const visible=approach&&!early&&!r.lifting
    this.marker.visible=!!visible
    if(visible){
      const peak=r.course.arc(next.arc),slope=r.course.arc(next.arc-1)
      const width=slope.dx*r.waveScale
      const x=(peak.x-r.x)*r.waveScale
      const strength=smooth(-.98,.19,r.time-next.from)
      const ready=r.primed?1:r.liftReady?1-smooth(LIFT_EARLY,LIFT_EARLY+.23,left):0
      u.ramp.value.set(x,width,strength,ready)
      // Keep the gold chevrons circular as the wave recedes in perspective.
      const distance=1+2*v.tangent/v.height*((x-v.offset)*Math.sin(v.yaw)*Math.cos(v.pitch)
        +(v.cameraY-peak.y*v.vertical)*Math.sin(v.pitch))
      const scale=clamp(v.height*.125,2.68,4.35)*clamp(distance,.92,1.56)
      this.marker.rotation.set(-v.pitch,-v.yaw,0,'YXZ')
      // Tuck the marker into the crest once the board itself reaches it.
      // Keep the remaining signal under the board and on the controls.
      const show=smooth(1.05,3.8,x)
      this.marker.position.set(x,peak.y*v.vertical+scale*(.48*show-.064),-.04)
      this.marker.scale.set(scale*.8*show,scale*show,1)
      this.marker.visible=show>.02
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
