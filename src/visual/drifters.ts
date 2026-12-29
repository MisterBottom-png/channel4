import * as T from 'three'
import { randomStream, smooth } from '../math.ts'
import type { Ride } from '../physics.ts'
import type { Ocean, View } from './ocean.ts'

type Vec=[number,number,number]

/** Hulls, swept tail fins, cockpit, running lights and engine plumes for the
 * shuttle traffic that moves between the floating settlements. */
function shuttle() {
  const pos:number[]=[],mark:number[]=[]
  function triangle(a:Vec,b:Vec,c:Vec,id=0) {
    pos.push(...a,...b,...c)
    mark.push(id,id,id)
  }
  function quad(a:Vec,b:Vec,c:Vec,d:Vec,id=0) {
    triangle(a,b,c,id)
    triangle(a,c,d,id)
  }
  for(const s of [-1,1]) {
    const lip:Vec=[1.54,.02,.094*s], bow:Vec=[.56,.26,.23*s], tail:Vec=[-.86,.17,.24*s]
    const bottom:Vec=[.7,-.14,.24*s], heel:Vec=[-.75,-.22,.24*s], vane:Vec=[-.98,.53,.2*s]
    quad(lip,bow,tail,bottom)
    triangle(tail,bottom,heel)
    triangle(tail,[-.39,.14,.21*s],vane)
    triangle([.41,.006,.207*s],[-.99,.018,.8*s],[-.75,-.084,.12*s])
    quad([.52,.092,.26*s],[.45,.21,.23*s],[.21,.21,.23*s],[.24,.092,.27*s],1)
    quad([-.97,.51,.207*s],[-.88,.45,.207*s],[-.88,.39,.207*s],[-.94,.39,.207*s],2)
    for(let i=0;i<4;i++){
      const x=-.68+.171*i
      quad([x,-.01,.26*s],[x+.09,-.01,.26*s],[x+.09,.052,.26*s],[x,.052,.26*s],1)
    }
    const h:Vec=[-.94,-.02,.37*s]
    const l:Vec=[-.95,-.145,.37*s]
    const f:Vec=[-.62,-.016,.37*s]
    const d:Vec=[-.58,-.137,.37*s]
    quad(h,l,d,f,2)
    triangle(h,l,[-4.2,-.12,.32*s],3)
  }
  quad([-.86,.17,-.24],[-.86,.17,.24],[.56,.26,.23],[.56,.26,-.23])
  quad([.56,.26,-.23],[1.54,.02,-.094],[1.54,.02,.094],[.56,.26,.23])
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('mark',new T.Float32BufferAttribute(mark,1))
  geo.computeVertexNormals()
  return geo
}

function fleet(ocean:Ocean) {
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      attribute float mark;
      varying vec4 vColor;
      uniform float time;
      uniform float beat;
      uniform float night;
      uniform vec3 surf;
      void main(){
        float light=dot(normal,vec3(.69,.66,-.14));
        vec3 base=mix(vec3(.066,.06,.21),vec3(.58,.235,.355),.34+.31*light);
        vec3 c=mix(base,vec3(.1,.096,.3),night*.44);
        float alpha=1.;
        float blink=.68+.29*beat+.57*pow(.5+.5*cos(time*6.+instanceMatrix[3].z),9.);
        if(mark>2.5) {
          float fade=smoothstep(-4.2,-.89,position.x);
          c=mix(vec3(1.,.207,.11),vec3(1.,.91,.54),fade);
          alpha=fade*blink*.88;
        }else if(mark>1.5) c=vec3(1.7,.74,.28)*(blink+.46);
        else if(mark>.5)c=surf+vec3(.43,.2,.3);
        vColor=vec4(c,alpha);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:'varying vec4 vColor; void main(){gl_FragColor=vColor;}'
  })
  const mesh=new T.InstancedMesh(shuttle(),mat,10)
  mesh.count=0
  mesh.renderOrder=-60
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}

const temp=new T.Object3D()
const wrap=(x:number,w:number)=>x-w*Math.floor(x/w+.5)
const maxParticles=600

/** One point batch for microbubbles, floating pollen and very distant beacons. */
export class Drifters {
  group=new T.Group()
  private geometry=new T.BufferGeometry()
  private vertex=new T.BufferAttribute(new Float32Array(maxParticles*3),3).setUsage(T.DynamicDrawUsage)
  private spec=new T.BufferAttribute(new Float32Array(maxParticles*3),3).setUsage(T.DynamicDrawUsage)
  private bubbles=new T.BufferGeometry()
  private split=0
  private px={value:32}
  private used=0
  private ships
  private seeds:number[]=[]
  seed(value:number){this.seeds=Array.from({length:2400},randomStream(value^456943))}
  constructor(ocean:Ocean) {
    this.ships=fleet(ocean)
    this.ships.layers.enable(1)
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
        uniform vec3 surf; uniform vec3 glint; uniform float treble; uniform float beat;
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
          }else if(vSpec.z<1.5){
            alpha*=(exp(-r*4.4)+.48*exp(-r*13.));
            color=mix(glint,color,.74)+.33;
          }else{
            float ray=exp(-abs(uv.y)*27.)*exp(-pow(abs(uv.x),2.)*4.);
            alpha*=(exp(-r*4.8)+.53*ray)*(.71+.36*beat);
            color=vSpec.z>2.5?surf+.54:vec3(1.,.53,.21);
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
    this.group.add(points,this.ships,air)
  }
  private dot(x:number,y:number,z:number,size:number,alpha:number,kind:number) {
    if(this.used>=maxParticles || alpha<.012)return
    this.vertex.setXYZ(this.used,x,y,z)
    this.spec.setXYZ(this.used,size,alpha,kind)
    this.used++
  }
  update(r:Ride,v:View,cameraZ:number,pix:number) {
    const {width:w,offset,cameraY,horizon,height:h,vertical:ys,time:t}=v
    const base=(horizon-.5)*h
    this.px.value=pix
    this.used=0
    const seed=this.seeds
    const quiet=v.reduced?.4:1
    const ships=this.ships
    let visible=0
    for(let i=0;i<8;i++){
      const dir=i%3?1:-1
      const x=wrap(26.08*i-10.9+quiet*t*dir*(3.74+seed[i]*2.33)-r.worldX*.238,209)
      if(Math.abs(x)>w*.5+4)continue
      const z=-28.2-31.3*seed[2+i]
      const f=1-z/cameraZ
      const size=.32+.37*seed[1+i]
      const phase=t*.69+i*7.9
      const pitch=.115*Math.cos(phase)
      const elev=8.94+seed[i+8]*14.6+1.66*Math.sin(phase)
      temp.position.set(offset+x*f,elev,z)
      temp.rotation.set(-.41+.34*Math.sin(phase*.42),dir<0?Math.PI-.17:.093,pitch,'YXZ')
      temp.scale.setScalar(size*f)
      temp.updateMatrix()
      ships.setMatrixAt(visible++,temp.matrix)
      const tail=new T.Vector3(-.84,-.083,0).applyMatrix4(temp.matrix)
      this.dot(tail.x,tail.y,tail.z+.32,size*1.35,.76+.21*Math.sin(t*7.+i),2)
      const beacon=new T.Vector3(1.14,.061,0).applyMatrix4(temp.matrix)
      this.dot(beacon.x,beacon.y,beacon.z+.29,.45,.9+.25*Math.sin(t*6.+i),3)
    }
    ships.count=visible
    ships.instanceMatrix.needsUpdate=true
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
      const x=wrap(a*82-r.worldX*drift+.31*Math.sin(t*1.87+d*35)+.14*quiet*t,82)
      if(Math.abs(x)>w*.5+1)continue
      const z=underwater?2.45+1.6*c:-7.1-c*14
      const f=1-z/cameraZ
      const y=underwater?r.course.at(r.x+offset+x).y*ys-.61-(1-u)*Math.max(9.8,h*.47)
        :cameraY+base-2.58+u*12.98+Math.sin(phase*.54)*.6
      if(y<cameraY-.5*h-.92) continue
      const fade=smooth(0,.15,u)*(1-smooth(.88,1,u))
      const shimmer=.67+.31*Math.sin(phase)
      this.dot(offset+x*f,cameraY+(y-cameraY)*f,z,(.049+.19*d*d)*(underwater?1:1.55),
        quiet*fade*shimmer*(.38+.53*e),underwater?0:1)
    }
    this.geometry.setDrawRange(0,this.split)
    this.bubbles.setDrawRange(this.split,this.used-this.split)
    this.spec.needsUpdate=this.vertex.needsUpdate=true
  }
}
