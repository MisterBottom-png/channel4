import { cloudLayer } from './horizon/weather.ts'
import { headroom, settings } from './horizon/journey.ts'
import type { World } from './world.ts'
import * as T from 'three'
import { clamp, randomStream } from '../math.ts'
import type { Ocean, View } from './ocean.ts'
import skyVert from '../shaders/sky.vert?raw'
import skyFrag from '../shaders/sky.frag?raw'
import planetVert from '../shaders/planet.vert?raw'
import planetFrag from '../shaders/planet.frag?raw'

function stars(ocean:Ocean) {
  const pos:number[]=[],attrs:number[]=[]
  const rng=randomStream(70961)
  for(let i=0;i<1790;i++){
    const yaw=rng()*2.34-1.08
    const elevation=.10+rng()*.51
    pos.push(3160*Math.sin(yaw),3160*Math.tan(elevation),-3160*Math.cos(yaw))
    attrs.push(rng(),rng(),rng()**5)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('spec',new T.Float32BufferAttribute(attrs,3))
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec3 spec; varying vec3 vSpec; varying vec3 dir; uniform float pixel;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        dir=normalize((modelMatrix*vec4(position,1.)).xyz-cameraPosition);
        gl_PointSize=(1.61+spec.z*5.7)*pixel;
        vSpec=vec3(spec.x,spec.y,smoothstep(232.,722.,position.y));
      }`,
    fragmentShader:`
      varying vec3 vSpec;
      varying vec3 dir;
      uniform vec3 sunDirection;
      uniform vec4 orbit;
      uniform float time;
      uniform vec4 coastalTone;
      uniform float coastalMotion;
      uniform vec4 atmosphere;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float mask=exp(-length(uv)*3.1)*(1.-smoothstep(.72,1.,length(uv)));
        float a=vSpec.z*(.27+.79*atmosphere.w);
        a*=.61+.28*sin(coastalMotion*time*1.7+vSpec.x*400.)+.18*coastalTone.z;
        vec3 c=mix(vec3(.62,.85,1.),vec3(1.,.51,.27),vSpec.y);
        a*=smoothstep(orbit.x,orbit.x*1.6,distance(dir,sunDirection));
        gl_FragColor=vec4(c+.35,a*mask);
      }`
  })
  const field=new T.Points(geo,mat)
  field.renderOrder=-220
  return field
}

function globe(ocean:Ocean) {
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,
    vertexShader:planetVert,fragmentShader:planetFrag
  })
  return new T.Mesh(new T.SphereGeometry(1,72,40),mat)
}

function rings(ocean:Ocean) {
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float night;
      uniform float beat;
      uniform vec3 surf;
      varying vec3 local;
      void main(){
        float r=length(local.xy);
        float grit=texture2D(noiseMap,vec2(r*1.52,.11)).r;
        float belt=smoothstep(1.31,1.58,r)*(1.-smoothstep(1.77,1.97,r));
        float a=belt*(.22+.25*grit)+.59*exp(-abs(r-2.008)*104.)+.44*exp(-abs(r-2.15)*63.);
        a+=.21*exp(-abs(r-1.24)*35.)+.11*exp(-abs(r-2.23)*34.);
        a*=1.-.91*exp(-abs(r-1.738)*79.);
        float shade=smoothstep(-1.2,.65,local.x);
        vec3 color=mix(vec3(.396,.287,.74),mix(vec3(1.,.558,.258),surf,night),shade);
        gl_FragColor=vec4(color+.19*grit+.18*shade,a*(.69+.38*shade+.09*beat));
      }`
  })
  const mesh=new T.Mesh(new T.RingGeometry(1.18,2.38,152,1),mat)
  mesh.rotation.x=Math.PI*.468
  mesh.renderOrder=-218
  return mesh
}

/** Celestial geometry is in the same frustum as the sea. The far dome scatters
 * the sunset and samples cloud density along the world-space view direction. */
export class Sky {
  group=new T.Group()
  private globe
  private belt
  private system=new T.Group()
  private field
  private ocean:Ocean
  constructor(ocean:Ocean) {
    this.ocean=ocean
    const dome=new T.Mesh(new T.SphereGeometry(3800,32,20),new T.ShaderMaterial({
      vertexShader:skyVert,fragmentShader:skyFrag,uniforms:ocean.uniforms,side:T.BackSide,depthWrite:false
    }))
    // Opaque land and sea fill depth first. Only the uncovered sky and
    // its reflection need atmospheric shading.
    dome.renderOrder=20
    this.field=stars(ocean)
    this.globe=globe(ocean)
    this.belt=rings(ocean)
    this.system.add(this.globe,this.belt)
    this.group.add(dome,this.field,this.system,cloudLayer(ocean,false),cloudLayer(ocean,true))
  }
  update(v:View,world:World) {
    const aspect=v.width/v.height
    const w=clamp(aspect/1.76,.24,1.18)
    const t=v.time
    const orbit=v.reduced?0:t
    const center=v.heading
    const o=world.orbit
    const u=this.ocean.uniforms
    const p=settings[world.coast]
    const span=Math.pow(w,.71)
    const weather=u.weather.value
    const room=headroom(aspect,v.height/v.worldPerPixel)
    const radius=p.radius*(.95+.13*o.sunRadius/.1)*(.49+.51*Math.sqrt(w))*room
    u.orbit.value.set(radius,Number(p.id===2),Number(p.id===5),o.aurora)
    const azimuth=center+o.side*(p.sun+.14*(o.sunYaw-.263)+.032*Math.cos(.032*orbit+o.phase))*span
    const el=(p.alt+.007*Math.sin(orbit*.042+o.phase)+.013*(weather.x-.5))*room
    u.sunDirection.value.set(Math.sin(azimuth),Math.tan(el),-Math.cos(azimuth)).normalize()
    // Distant bodies have their own orbital plane and drift more slowly
    // than every layer of land. The city planet rises opposite its towers.
    this.system.visible=p.moon>0
    const angle=center-o.side*(p.orbit+.086*(o.yaw-.27)+.032*Math.sin(orbit*.023+o.phase))*span
    const distance=2470
    const elevation=(p.high+.018*Math.sin(orbit*.036+o.phase))*room
    this.system.position.set(distance*Math.sin(angle),distance*elevation,-distance*Math.cos(angle))
    this.system.scale.setScalar(distance*p.moon*room*(.30+.7*Math.sqrt(w))*(.91+.93*o.scale))
    this.system.rotation.set(.067*Math.sin(o.phase+.017*orbit),-angle,o.tilt*.73,'YXZ')
    this.belt.visible=p.id===4
    this.belt.rotation.x=Math.PI*(.431+.021*Math.cos(o.phase))
    this.globe.rotation.y=orbit*.027+o.phase
    this.field.rotation.y=.0012*orbit+.2*Math.sin(o.phase)
    this.field.rotation.z=.036*Math.cos(o.phase)
  }
}
