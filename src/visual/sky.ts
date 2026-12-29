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
    pos.push(2380*Math.sin(yaw),2380*Math.tan(elevation),-2380*Math.cos(yaw))
    attrs.push(rng(),rng(),rng()**5)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('spec',new T.Float32BufferAttribute(attrs,3))
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec3 spec; varying vec3 vSpec; uniform float pixel;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=(1.61+spec.z*5.7)*pixel;
        vSpec=vec3(spec.x,spec.y,smoothstep(245.,844.,position.y));
      }`,
    fragmentShader:`
      varying vec3 vSpec;
      uniform float time;
      uniform float treble;
      uniform float night;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float mask=exp(-length(uv)*3.1)*(1.-smoothstep(.72,1.,length(uv)));
        float a=vSpec.z*(.44+.32*sin(time*2.7+vSpec.x*400.)+.36*night+.19*treble);
        vec3 c=mix(vec3(.62,.85,1.),vec3(1.,.51,.27),vSpec.y);
        gl_FragColor=vec4(c+.35,a*mask);
      }`
  })
  const field=new T.Points(geo,mat)
  field.renderOrder=-220
  return field
}

function globe(ocean:Ocean,moon=false) {
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,defines:moon?{MOON:1}:{},
    vertexShader:planetVert,fragmentShader:planetFrag
  })
  return new T.Mesh(new T.SphereGeometry(1,moon?32:80,moon?20:44),mat)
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
  private moon
  private system=new T.Group()
  private field
  private ocean:Ocean
  constructor(ocean:Ocean) {
    this.ocean=ocean
    const dome=new T.Mesh(new T.SphereGeometry(3800,32,20),new T.ShaderMaterial({
      vertexShader:skyVert,fragmentShader:skyFrag,uniforms:ocean.uniforms,side:T.BackSide,depthWrite:false
    }))
    dome.renderOrder=-1000
    this.field=stars(ocean)
    this.globe=globe(ocean)
    this.moon=globe(ocean,true)
    this.system.add(this.globe,rings(ocean))
    this.system.rotation.set(.013,-.27,.262,'ZXY')
    this.group.add(dome,this.field,this.system,this.moon)
  }
  update(v:View) {
    const aspect=v.width/v.height
    const w=clamp(aspect/1.76,.24,1.18)
    const t=v.time
    const orbit=v.reduced?0:t
    const center=(.343-.138*(1-clamp((aspect-.59)/.71)))*Math.min(1,1.96/aspect)
    const azimuth=center+.349*w+.009*Math.cos(.029*orbit)
    const el=.038+.008*Math.sin(orbit*.088)
    this.ocean.uniforms.sunDirection.value.set(Math.sin(azimuth),Math.tan(el),-Math.cos(azimuth)).normalize()
    const angle=center-.334*w+.025*Math.sin(orbit*.036)
    const distance=1500
    this.system.position.set(distance*Math.sin(angle),distance*(.144+.012*Math.sin(orbit*.047)), -distance*Math.cos(angle))
    this.system.scale.setScalar(109*(.37+.63*Math.sqrt(w)))
    this.globe.rotation.y=t*.009
    this.field.rotation.y=.0012*orbit
    const yaw=angle-.24*w-.083*(1-w)+.031*Math.sin(orbit*.045)
    this.moon.position.set(1050*Math.sin(yaw),113+Math.cos(orbit*.088)*24,-1050*Math.cos(yaw))
    this.moon.scale.setScalar(24*(.55+.45*w))
    this.moon.rotation.y=orbit*.013
  }
}
