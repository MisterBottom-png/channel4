import * as T from 'three'
import { randomStream } from '../math.ts'
import type { Jet } from './shore.ts'
import type { Ocean } from './ocean.ts'
import vertex from '../shaders/breaker.vert?raw'
import fragment from '../shaders/breaker.frag?raw'
import shore from '../shaders/shore.glsl?raw'
import swell from '../shaders/swell.glsl?raw'

/** One shared draw call for whitewater at the feet of the islands. Emitters
 * carry world coordinates, so a camera pan never slides spray along a cliff. */
export function breakers(jets:Jet[],ocean:Ocean){
  const pos:number[]=[],velocity:number[]=[],current:number[]=[]
  const rng=randomStream(91881)
  for(const jet of jets) {
    const n=jet.z> -54?36:jet.z> -137?27:jet.z> -258?13:7
    for(let i=0;i<n;i++){
      pos.push(jet.x,jet.span,jet.z)
      current.push(jet.nx,jet.nz,jet.exposure,+(i%4===0))
      velocity.push(rng(),rng(),rng(),rng())
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('current',new T.Float32BufferAttribute(current,4))
  geo.setAttribute('throwData',new T.Float32BufferAttribute(velocity,4))
  const mat=new T.ShaderMaterial({
    uniforms:ocean.uniforms,vertexShader:shore+swell+vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,
  })
  const spray=new T.Points(geo,mat)
  spray.frustumCulled=false
  spray.renderOrder=-2
  const anchors=geo.getAttribute('position')
  const lower=(x:number)=>{
    let a=0,b=anchors.count
    while(a<b){
      const k=(a+b)>>1
      if(anchors.getX(k)<x)a=k+1
      else b=k
    }
    return a
  }
  return Object.assign(spray,{follow(x:number){
    const first=lower(x-650)
    geo.setDrawRange(first,lower(x+1560)-first)
  }})
}
