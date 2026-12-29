import * as T from 'three'
import { randomStream, smooth } from '../math.ts'
import type { Ride } from '../physics.ts'
import type { Ocean, View } from './ocean.ts'

const wrap=(x:number,w:number)=>x-w*Math.floor(x/w+.5)
const maxParticles=600

/** One point batch for microbubbles and floating pollen. */
export class Drifters {
  group=new T.Group()
  private geometry=new T.BufferGeometry()
  private vertex=new T.BufferAttribute(new Float32Array(maxParticles*3),3).setUsage(T.DynamicDrawUsage)
  private spec=new T.BufferAttribute(new Float32Array(maxParticles*3),3).setUsage(T.DynamicDrawUsage)
  private bubbles=new T.BufferGeometry()
  private split=0
  private px={value:32}
  private used=0
  private seeds:number[]=[]
  seed(value:number){this.seeds=Array.from({length:2400},randomStream(value^456943))}
  constructor(ocean:Ocean) {
    this.geometry.setAttribute('position',this.vertex)
    this.geometry.setAttribute('spec',this.spec)
    const mat=new T.ShaderMaterial({
      uniforms:{...ocean.uniforms,px:this.px},
      vertexShader:`
        attribute vec3 spec; varying vec3 vSpec; uniform float px;
        void main(){
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=clamp(px*spec.x,1.3,96.);
          vSpec=spec;
        }`,
      fragmentShader:`
        varying vec3 vSpec;
        uniform vec3 surf; uniform vec3 glint; uniform float treble;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float r=length(uv);
          float alpha=vSpec.y;
          vec3 color=vec3(.93,.68,.43);
          if(vSpec.z<.5){
            float reflection=1.-smoothstep(.0,.32,length(uv+vec2(.31,.43)));
            float ring=1.-smoothstep(.0,.18,abs(r-.61));
            float glow=exp(-2.3*r);
            alpha*=(.24*ring+glow*.52+reflection+.19*treble*glow);
            color=mix(surf,vec3(.53,.89,1.),.43)+reflection;
          }else{
            alpha*=(exp(-r*4.4)+.48*exp(-r*13.));
            color=mix(glint,color,.74)+.33;
          }
          gl_FragColor=vec4(color,alpha*(1.-smoothstep(.84,1.,r)));
        }`,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    })
    const points=new T.Points(this.geometry,mat)
    points.frustumCulled=false
    points.renderOrder=-43
    this.bubbles.setAttribute('position',this.vertex)
    this.bubbles.setAttribute('spec',this.spec)
    const air=new T.Points(this.bubbles,mat)
    air.frustumCulled=false
    air.layers.set(2)
    this.group.add(points,air)
  }
  private dot(x:number,y:number,z:number,size:number,alpha:number,kind:number) {
    if(this.used>=maxParticles || alpha<.012)return
    this.vertex.setXYZ(this.used,x,y,z)
    this.spec.setXYZ(this.used,size,alpha,kind)
    this.used++
  }
  update(r:Ride,v:View,eye:T.Vector3,pix:number) {
    const {offset,cameraY,horizon,height:h,vertical:ys,time:t}=v
    const base=(horizon-.5)*h
    this.px.value=pix
    this.used=0
    const seed=this.seeds
    const quiet=v.reduced?.4:1
    // The projected habitat is wider than the view. Wrap outside the frustum
    // instead of changing the wrap interval every time the camera zooms.
    this.split=this.used
    for(let i=301;i<706;i++) {
      if(i===405)this.split=this.used
      const idx=i%405*5
      const a=seed[idx],b=seed[idx+1],c=seed[idx+2],d=seed[idx+3],e=seed[idx+4]
      const underwater=i>=405
      const age=t*(underwater?.169:.097)*(.28+e)+b
      const u=age-Math.floor(age)
      const phase=2.3*t+312*d
      const drift=underwater?.86+.24*c:.24+.46*b
      const x=wrap(a*122-r.worldX*drift+.31*Math.sin(t*1.87+d*35)+.14*quiet*t,122)+16
      if(x+offset<v.left-1||x+offset>v.right+1)continue
      const z=underwater?2.45+1.6*c:-7.1-c*14
      const f=1-z/eye.z
      const y=underwater?r.course.at(r.x+(offset+x)/r.waveScale).y*ys-.61-(1-u)*Math.max(9.8,h*.47)
        :cameraY+base-2.58+u*12.98+Math.sin(phase*.54)*.6
      if(y<cameraY-.5*h-.92) continue
      const fade=smooth(0,.15,u)*(1-smooth(.88,1,u))
      const shimmer=.67+.31*Math.sin(phase)
      this.dot(eye.x+(offset+x-eye.x)*f,eye.y+(y-eye.y)*f,z,(.049+.19*d*d)*(underwater?1:1.55),
        quiet*fade*shimmer*(.38+.53*e),underwater?0:1)
    }
    this.geometry.setDrawRange(0,this.split)
    this.bubbles.setDrawRange(this.split,this.used-this.split)
    this.spec.needsUpdate=this.vertex.needsUpdate=true
  }
}
