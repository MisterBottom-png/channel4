import * as T from 'three'
import { clamp, lerp, smooth } from '../../math.ts'
import type { Ocean, View } from '../ocean.ts'
import type { World } from '../world.ts'
import { approach, headroom, journey } from './journey.ts'
import { materials } from './form.ts'
import { eruption } from './weather.ts'
import { ventHeight } from './nature.ts'
import flares from '../../shaders/flares.vert?raw'
import scattering from '../../shaders/flares.frag?raw'
import { landmarkModel } from './landmark.ts'
import vertex from '../../shaders/landmark.vert?raw'
import fragment from '../../shaders/landmark.frag?raw'

/** One far landmark sits beyond both physical coast bands. Its bearing
 * stays anchored to the landscape during steering, camera bob and lift.
 * The reflected pass uses precisely the same meshes and light. */
export class Backdrop {
  readonly group=new T.Group()
  private mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private plume?:ReturnType<typeof eruption>
  private lights:T.Points<T.BufferGeometry,T.ShaderMaterial>
  private ocean:Ocean
  private journey
  constructor(ocean:Ocean,w:World){
    this.ocean=ocean
    this.journey=journey(w)
    const mat=new T.ShaderMaterial({
      uniforms:ocean.uniforms,vertexShader:vertex,fragmentShader:fragment,
      defines:materials,side:T.DoubleSide
    })
    const model=landmarkModel(w)
    this.mesh=new T.Mesh(model.stone,mat)
    this.lights=new T.Points(model.light,new T.ShaderMaterial({
      uniforms:ocean.uniforms,vertexShader:flares,fragmentShader:scattering,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false
    }))
    this.lights.renderOrder=-204.5
    this.mesh.add(this.lights)
    if(w.coast==='caldera'){
      this.plume=eruption(ocean,ventHeight(w))
      this.mesh.add(this.plume)
    }
    this.group.add(this.mesh)
  }
  update(v:View) {
    const j=this.journey,m=this.mesh
    const a=approach(j,v.time,v.reduced)
    const aspect=v.width/v.height
    const w=clamp(aspect/1.76,.18,1.28)
    const xScale=Math.pow(w,.71)
    const p=j.featured
    const direction=-j.side*p.bearing+j.heading+a.side
    const depth=1024*a.distance
    this.group.rotation.y=-v.heading
    m.position.set(depth*direction*xScale,0,-depth)
    m.rotation.y=a.turn
    const narrow=1-smooth(.53,1.37,aspect)
    const room=headroom(aspect,v.height/v.worldPerPixel)
    const width=lerp(1.28,.738,narrow)*j.breadth
    m.scale.set(width*Math.sqrt(room),lerp(.884,.778,narrow)*j.scale*room,.84)
    const u=this.ocean.uniforms
    const power=u.coastalTone.value
    const lift=smooth(.04,.64,v.flight)
    const peak=Math.max(lift*.89,v.stage.release,.56*u.lift.value,.43*v.stage.gather)
    const glow=v.reduced?.15*power[3]:peak
    u.vista.value.set(v.heading,a.tone,glow,a.light)
    u.atmosphere.value.set(p.id,j.side,p.cloud,p.night)
  }
  dispose(){
    this.plume?.geometry.dispose()
    this.plume?.material.dispose()
    this.lights.geometry.dispose()
    this.lights.material.dispose()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.group.removeFromParent()
  }
}
