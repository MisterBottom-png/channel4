import * as T from 'three'
import { randomStream } from '../math.ts'
import type { Ocean } from './ocean.ts'
import type { Coast, World } from './world.ts'
import winds from '../shaders/wind.vert?raw'
import vertex from '../shaders/weather.vert?raw'
import fragment from '../shaders/weather.frag?raw'

export type Source={
  mesh:T.Mesh
  coast:Coast
  vent:boolean
  span:number
}

/** Track-specific particle habitats in the world frame. Project everything
 * through the normal and reflected cameras, including the crater emissions.
 * The volcanic vents use the actual top of their own generated crater. */
export function weather(world:World,sources:Source[],ocean:Ocean){
  const pos:number[]=[],current:number[]=[],spec:number[]=[]
  const rng=randomStream(world.seed^0x7d314aba)
  function put(x:number,y:number,z:number,span:number,kind:number,n:number,s:number){
    for(let i=0;i<n;i++){
      pos.push(x,y,z)
      current.push(span,kind,s,rng())
      spec.push(rng(),rng(),rng(),rng())
    }
  }
  for(const {mesh,span,coast,vent} of sources){
    const {x,z}=mesh.position
    const s=mesh.scale.x
    const outlets=mesh.geometry.userData.outlets as [number,number,number][]|undefined
    if(outlets){
      mesh.updateMatrix()
      for(const [x,r,z] of outlets){
        const p=new T.Vector3(x,0,z).applyMatrix4(mesh.matrix)
        put(p.x,.17,p.z,span,7,48,.67*r*s)
      }
    }else if(vent){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
      const h=mesh.geometry.boundingBox!.max.y*mesh.scale.y
      put(x+s,h-.33*s,z,span,0,31,s)
      put(x+s,h-.51*s,z,span,1,63,s)
    }else if(coast==='garden'){
      put(x,5*s,z+1.6*s,span,2,38,s)
    }else if(coast==='city'&&rng()>.44){
      put(x,4.7*s,z+3.25*s,span,4,11,s)
    }else if(coast==='reef'){
      put(x,3.8*s,z+1.3*s,span,5,11,s)
    }else if(coast==='sails'&&rng()>.45){
      put(x,6.8*s,z,span,6,4,s)
    }
  }
  // A field of close, faster-moving airborne particles in front of the
  // islands supplies a second parallax scale. Keep the riding lane clear.
  const air=world.coast==='glacier'?3:world.coast==='garden'?2:world.coast==='caldera'?1:-1
  if(air!==-1){
    const n=air===3?258:air===2?90:121
    for(let i=0;i<n;i++){
      put(rng()*171,2+rng()*17,-5.7-rng()*17,171,air,1,.48+rng()*.42)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('source',new T.Float32BufferAttribute(current,4))
  geo.setAttribute('path',new T.Float32BufferAttribute(spec,4))
  const p=new T.Points(geo,new T.ShaderMaterial({
    uniforms:ocean.uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,
  }))
  p.frustumCulled=false
  p.renderOrder=-39
  return p
}

/** Short glints of salt mist in the peripheral vision at high speed. They
 * are entirely wind-driven. Only the separate air trail follows a board. */
export function wind(ocean:Ocean){
  const rand=randomStream(76275)
  const data:number[]=[],seeds:number[]=[]
  for(let i=0;i<48;i++){
    const seed=[rand(),rand(),rand(),rand()]
    for(const k of [0,1,2,2,3,0]){
      data.push(k===1||k===2?1:0,k<2?-1:1,0)
      seeds.push(...seed)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
  const streaks=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:ocean.uniforms,vertexShader:winds,
    fragmentShader:`
      varying vec4 tintAlpha;
      varying vec2 uvWind;
      void main(){
        float a=smoothstep(.0,.91,uvWind.x)*(1.-smoothstep(.88,1.,uvWind.x));
        gl_FragColor=tintAlpha*vec4(1.,1.,1.,a*(1.-abs(uvWind.y)));
      }`,
    transparent:true,side:T.DoubleSide,forceSinglePass:true,
    depthTest:false,depthWrite:false,blending:T.AdditiveBlending
  }))
  streaks.frustumCulled=false
  streaks.renderOrder=40
  return streaks
}
