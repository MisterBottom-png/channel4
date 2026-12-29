import { CURRENT } from '../swell.ts'
import * as T from 'three'
import { TAU, randomStream } from '../math.ts'
import type { Ride } from '../physics.ts'
import type { Ocean, View } from './ocean.ts'
import { BANDS } from '../spectrum.ts'

/** Mineral growths just offshore translate a logarithmic spectrum into
 * height. The rows curve away from the riding line and cast water reflections. */
function crystals() {
  const pos:number[]=[],data:number[]=[]
  const rng=randomStream(77154)
  for(let i=0;i<BANDS.length;i++) {
    const j=i-(BANDS.length-1)/2
    const radius=.213+.13*rng()
    const offset=rng()*TAU
    const drift=(rng()-.5)*.51
    const height=1.27+.63*Math.cos(j*.46)+.41*rng()
    const step=(u:number,a:number,k:number)=>{
      const theta=offset+k*TAU/5
      pos.push(j*.911+Math.cos(theta)*radius*a+drift*u, u<0?u:height*u,-j*j*.071+Math.sin(theta)*radius*a)
      data.push(i,u)
    }
    const rings=[[-3.4,1.52],[.04,1.18],[.78,.78],[1,.018]]
    for(let k=0;k<5;k++)for(let m=1;m<4;m++){
      const [u,a]=rings[m-1],[v,b]=rings[m]
      step(u,a,k);step(v,b,k);step(v,b,k+1)
      step(v,b,k+1);step(u,a,k+1);step(u,a,k)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('vein',new T.Float32BufferAttribute(data,2))
  geo.computeVertexNormals()
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,2,-1),12)
  return geo
}

export class Crystals {
  group=new T.Group()
  private specimens:T.Mesh[]=[]
  private locations:number[]=[]
  private ride?:Ride
  constructor(ocean:Ocean) {
    const geometry=crystals()
    const mat=new T.ShaderMaterial({
      vertexShader:`
        uniform float frequencies[16];
        uniform float intensity;
        uniform float beat;
        uniform float energy;
        uniform float barAccent;
        uniform float anticipation;
        attribute vec2 vein;
        varying vec4 emission;
        void main(){
          float power=frequencies[int(vein.x)];
          vec3 p=position;
          float height=mix(.53,power*power,intensity);
          p.y+=max(.0,vein.y)*(height*(2.9+.45*energy+.47*anticipation*intensity)+beat*.31+.43*barAccent);
          emission=vec4(vein.x/15.,vein.y,.5+.49*normal.x,power);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform vec3 surf;
        uniform vec3 glint;
        uniform float beat;
        varying vec4 emission;
        void main(){
          float t=emission.y;
          float facet=emission.z;
          vec3 tone=mix(surf,glint,emission.x);
          vec3 c=vec3(.063,.044,.154)+tone*(.12+.32*facet+.16*emission.w)*(.5+max(.0,t));
          float edge=1.-smoothstep(.0,.032,abs(t-.742));
          float base=1.-smoothstep(.0,.026,abs(t-.22));
          float point=smoothstep(.71,.96,t);
          c+=tone*(edge+.47*base+.71*point)*(.53+.44*beat+.34*emission.w);
          c+=vec3(.37,.54,.56)*point*(.3+.7*emission.w);
          gl_FragColor=vec4(c,1.);
        }`,
      uniforms:ocean.uniforms,side:T.DoubleSide
    })
    for(let i=0;i<4;i++){
      const mesh=new T.Mesh(geometry,mat)
      mesh.layers.enable(1)
      this.group.add(mesh)
      this.specimens.push(mesh)
    }
  }
  update(r:Ride,v:View) {
    if(this.ride!==r){
      this.ride=r
      this.locations.length=0
      const {phrases,sections}=r.chart
      // Anticipate a change in the arrangement by at most one beat.
      for(let i=1;i<sections.length;i++){
        this.locations.push(r.course.timeline(sections[i].start).x+CURRENT*sections[i].start+4.4)
      }
      for(const phrase of phrases){
        if(phrase.start<3.6)continue
        const x=r.course.timeline(phrase.start).x+CURRENT*phrase.start
        if(this.locations.every(loc=>Math.abs(x-loc)>65))this.locations.push(x)
      }
      this.locations.sort((a,b)=>a-b)
    }
    let used=0
    const radius=Math.max(v.width*1.1,72)
    for(let i=0;i<this.locations.length;i++){
      const x=this.locations[i]-r.worldX
      if(x<v.offset-radius)continue
      if(x>v.offset+radius||used===this.specimens.length)break
      const item=this.specimens[used++]
      item.visible=true
      item.position.set(x,0,-12.5-2.4*(i%3))
      item.rotation.y=i%2?.28:-.24
    }
    for(;used<this.specimens.length;used++)this.specimens[used].visible=false
  }
}
