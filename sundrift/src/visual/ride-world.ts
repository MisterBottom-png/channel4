import { frameLane, surfLens } from './camera.ts'
import { direct } from './staging.ts'
import { routeFor } from './route.ts'
import { worldFor, type World } from './world.ts'
import * as T from 'three'
import { clamp, damp, lerp, randomStream, smooth } from '../math.ts'
import { scenePulse, type Rhythm } from '../analysis.ts'
import type { Ride, RideEvent } from '../physics.ts'
import type { Studio } from './studio.ts'
import { Ocean, type View } from './ocean.ts'
import { Sky } from './sky.ts'
import { Scenery } from './scenery.ts'
import { Fauna } from './fauna.ts'
import { wind } from './weather.ts'
import { Drifters } from './drifters.ts'
import { AirTrail } from './wake.ts'
import { Spray } from './spray.ts'
import { Silhouette } from './silhouette.ts'
import { Liftoff, flightState } from './liftoff.ts'

const _v = new T.Vector3()
type Particle={x:number;y:number;vx:number;vy:number;life:number;t:number;size:number;warm:number}

class Lights {
  group=new T.Group()
  private sparks:Particle[]=[]
  private geo=new T.BufferGeometry()
  private motes=new T.BufferGeometry()
  private mat:T.ShaderMaterial
  private rand=randomStream(417655)
  constructor(ocean:Ocean) {
    for(const [geo,n] of [[this.geo,360],[this.motes,50]] as const) {
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
      geo.setAttribute('details',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
    }
    this.mat=new T.ShaderMaterial({
      vertexShader:`
        attribute vec3 details;varying vec3 attr;uniform float px;uniform float displayScale;
        void main(){
          attr=details;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          float floorSize=details.z>2.5?18.:details.z>1.5?12.:0.;
          gl_PointSize=max(max(1.,floorSize*displayScale),details.x*px);
        }`,
      fragmentShader:`
        varying vec3 attr; uniform float beat;uniform vec3 glint;uniform vec3 surf;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float d=length(uv);
          float a=attr.y;
          float kind=attr.z;
          vec3 c;
          if(kind>1.5){
            float gem=abs(uv.x)+abs(uv.y);
            float strong=step(2.5,kind);
            vec3 hue=mix(vec3(.31,.98,1.),vec3(1.,.71,.19),strong);
            float aa=max(.043,.58*fwidth(gem));
            float inside=1.-smoothstep(.486-aa,.486+aa,gem);
            float core=1.-smoothstep(.256-aa,.256+aa,gem);
            c=mix(vec3(.032,.045,.155),hue,inside);
            c=mix(c,vec3(1.),core*.9);
            float boundary=.745-.06*strong;
            a*=1.-smoothstep(boundary-aa,boundary+aa,gem);
          }else{
            c=mix(surf+.3,vec3(1.,.8,.34),kind);
            c+=exp(-d*5.)+.16*beat;
            a*=1.-smoothstep(.15,.95,d);
          }
          gl_FragColor=vec4(c,a);
        }`,
      uniforms:{...ocean.uniforms,px:{value:40}},transparent:true,depthWrite:false,blending:T.AdditiveBlending
    })
    // Additive particles may wash out in sunlight. The cue diamonds
    // need a real dark edge, while sharing the same live uniforms.
    const cues=new T.ShaderMaterial({vertexShader:this.mat.vertexShader,fragmentShader:this.mat.fragmentShader,
      uniforms:this.mat.uniforms,transparent:true,depthWrite:false})
    for(const g of [this.geo,this.motes]){
      const p=new T.Points(g,g===this.motes?cues:this.mat)
      p.frustumCulled=false
      this.group.add(p)
    }
  }
  clear() {this.sparks.length=0}
  add(e:RideEvent) {
    if(e.type==='offbeat'||e.type==='airtime')return
    const blast=e.type==='boost'||e.type==='drop'
    const win=e.type==='perfect'||e.type==='smooth'
    const count=blast?66:win?48:19
    const rng=this.rand
    for(let i=0;i<count && this.sparks.length<355;i++) {
      const rate=rng()
      this.sparks.push({x:e.x+(rng()-.5)*1.77,y:e.y+.083,vx:(rng()-.46)*(blast?26:18),vy:(blast?18:12.4)*rate-(blast?6:0),
        life:.29+rng()*.49,t:e.at,size:(.032+rng()*.21)*(blast?1.52:1),warm:win||blast?rng():.065})
    }
  }
  update(r:Ride,frame:View,pixel:number,size:number) {
    this.mat.uniforms.px.value=pixel
    const p=this.geo.getAttribute('position'),d=this.geo.getAttribute('details')
    let j=0
    this.sparks=this.sparks.filter(a=>r.time-a.t<a.life)
    for(const a of this.sparks) {
      const t=r.time-a.t,f=t/a.life
      p.setXYZ(j,(a.x-r.x)*r.waveScale+a.vx*t,(a.y+a.vy*t-12*t*t)*frame.vertical,.87)
      d.setXYZ(j,a.size*(1-f*.47),1-f*f,a.warm)
      j++
    }
    this.geo.setDrawRange(0,j)
    p.needsUpdate=d.needsUpdate=true
    const l=this.motes.getAttribute('position'),m=this.motes.getAttribute('details')
    let k=0
    const start=r.x+(frame.left-3)/r.waveScale
    const marks=r.course.markers(start,r.x+(frame.right+3)/r.waveScale)
    for(const a of marks) {
      if(k>=50) break
      const pulse=frame.pulse
      const note=a.beat===null
      const lift=note?.29+.16*pulse:a.strong?.71:.51
      const x=(a.x-r.x)*r.waveScale
      // Fade a beat as it passes under the nose. Keep it on the landing
      // slope if the rider is still airborne above it.
      const clear=smooth(2.07*size,3.26*size,Math.hypot(x,(a.y-r.y)*frame.vertical))
      l.setXYZ(k,x,a.y*frame.vertical+lift,.015)
      m.setXYZ(k,note?.35+.35*pulse:(a.strong?1.02:.58)+.14*pulse,
        (note?.66+.33*pulse:(.88+.12*pulse)*clear)*a.opacity,note?.09:a.strong?3:2)
      k++
    }
    this.motes.setDrawRange(0,k)
    l.needsUpdate=m.needsUpdate=true
  }
}

export class RideWorld {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(54,1,.23,4500)
  ocean=new Ocean()
  sky=new Sky(this.ocean)
  scenery?:Scenery
  private habitat?:World
  fauna=new Fauna(this.ocean)
  liftoff=new Liftoff(this.ocean)
  private silhouette=new Silhouette()
  drifters=new Drifters(this.ocean)
  wind=wind(this.ocean)
  trail=new AirTrail()
  spray=new Spray()
  lights=new Lights(this.ocean)
  private drift=0
  private flightFrame=0
  private follow=0
  private field=0
  private thrust=0
  private bend=0
  private tucked=0
  private previous:Ride|undefined
  private studio:Studio
  lastView?:View
  constructor(studio:Studio) {
    this.studio=studio
    this.scene.background=new T.Color('#0d1248')
    this.scene.add(this.sky.group,this.ocean.group,this.liftoff.group,this.silhouette.mesh,this.fauna.group,this.drifters.group,this.wind,this.trail.group,this.spray.group,this.lights.group)
    this.sky.group.traverse(m=>m.layers.enable(1))
  }
  view(r:Ride,beat:Rhythm,reduced:boolean,dt:number,preview=false):View {
    const {ratio,height:h}=this.studio
    const stage=direct(routeFor(r.chart,r.course),r.section,r.time,reduced)
    const above=Math.max(0,r.y-7)
    const portrait=1-smooth(.59,1.3,ratio)
    const flight=flightState(r,reduced)
    const targetHeight=clamp(22.5+stage.frame+.43*above-.145*clamp(r.worldSpeed-16,0,18),20.15,30.3)
    const baseH=Math.max((reduced?22.2:targetHeight)*1.038,29.3/ratio)+flight*(3.25+1.8*portrait)
    const ys=1+.43*portrait
    const b=r.height
    const look=ys*(6.35+.125*(r.y-2.5)+(.46+.195*flight)*above+.053*clamp(r.vy,-10,16))
    const y=lerp(look,7.25+.49*above,reduced?.67:0)
    const same=this.previous===r
    this.follow=same?damp(this.follow,y,4.35,dt):y
    this.field=same?damp(this.field,baseH,3.8,dt):baseH
    // Keep sudden lift events and viewport changes clear of the HUD.
    this.field= Math.max(this.field,Math.min(baseH,29.3/ratio))
    const cameraY=Math.max(this.follow,r.y*ys+3.46+1.91*portrait-this.field*(.315-.121*portrait))
    const pulse=scenePulse(beat,reduced)
    this.tucked=damp(this.tucked,r.diving?1:0,r.diving?32:42,dt)
    this.thrust=damp(this.thrust,smooth(.0,.93,b),14,dt)
    this.bend=damp(this.bend,Math.exp(-8*(r.time-r.lastLand)),19,dt)
    const width=this.field*ratio
    // Ease toward the centre as the wings open. On phones the long
    // feathers need more room, then the landing face needs it back.
    this.flightFrame=same&&!reduced?damp(this.flightFrame,flight,4.6,dt):flight
    const lead=preview?-.13:.229+.017*portrait+.006*stage.frame-(.058+.066*portrait)*this.flightFrame
    const speed=clamp((r.worldSpeed-21)/16,-.72,1.08)
    this.drift=same?damp(this.drift,speed,2.25,dt):speed
    const lens=surfLens(ratio,stage.turn,this.drift,this.flightFrame,reduced)
    const {tangent,yaw,heading}=lens
    this.camera.fov=lens.degrees
    const pitch=lens.pitch+stage.rise*(1-.59*portrait)
    const horizon=.5+Math.tan(pitch)/(2*tangent)
    const lane=frameLane(width,this.field,yaw,pitch,tangent,lead,cameraY)
    return {yaw,pitch,heading,tangent,stage,flight,height:this.field,width,vertical:ys,...lane,horizon,
      worldPerPixel:this.field/h,reduced,boost:Math.exp(-(r.time-r.lastBoost)*1.84),pulse,time:r.time}
  }
  draw(r:Ride,beat:Rhythm,dt:number,reduced=false,fx:RideEvent[]=[],preview=false) {
    const {studio,scene,camera}=this
    if(!studio.active)return
    const habitat=worldFor(r.chart)
    if(!this.scenery||this.habitat!==habitat){
      this.scenery?.dispose()
      this.scenery=new Scenery(this.ocean,r)
      this.scenery.group.traverse(m=>m.layers.enable(1))
      this.scene.add(this.scenery.group)
      this.fauna.seed(habitat.seed)
      this.drifters.seed(habitat.seed)
      this.habitat=habitat
    }
    if(this.previous!==r){
      this.lights.clear()
      this.bend=this.thrust=this.tucked=0
    }
    const view=this.view(r,beat,reduced,dt,preview&&window.innerWidth>window.innerHeight)
    this.previous=r
    this.lastView=view
    const root=studio.active.root
    const {cameraY,offset,height,pulse,vertical:ys}=view
    if(root.parent!==scene)scene.add(root)
    const dist=height/(2*view.tangent)
    camera.aspect=studio.ratio
    camera.rotation.set(-view.pitch,-view.yaw,0,'YXZ')
    camera.position.set(0,0,dist).applyQuaternion(camera.quaternion)
    camera.position.x+=offset
    camera.position.y+=cameraY
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.ocean.setDetail(studio.resolution)
    this.ocean.update(r,view,beat)
    this.sky.update(view,habitat)
    this.scenery.update(r,view)
    this.fauna.update(r,view,camera.position)
    const ratio=studio.renderer.getPixelRatio()
    const pix=ratio/view.worldPerPixel
    this.drifters.update(r,view,camera.position,pix)
    this.wind.visible=!reduced&&(this.ocean.uniforms.wind.value>.065||view.boost>.035)
    if(!reduced)for(const evt of fx)this.lights.add(evt)
    const size=1.008+clamp((1.41-studio.ratio)*.65,0,.62)
    this.lights.update(r,view,pix,size)
    const angle=Math.atan(Math.tan(r.angle)*ys/r.waveScale)
    const trick=r.trickTime<.72 && !r.grounded && !reduced ? clamp(r.trickTime/.72):0
    studio.active.pose({
      time:r.time,fly:this.thrust,tuck:this.tucked,speed:r.worldSpeed*.052,pulse,hit:this.bend,
      flight:view.flight,trick,pitch:angle,showcase:false
    })
    root.position.set(0,r.y*ys+.397*size+.045*Math.sin(r.time*9.3),.15)
    root.rotation.set(-.04,-.069,angle,'ZXY')
    root.scale.setScalar(size)
    this.liftoff.update(r,view,studio.selected,size,camera,studio.active.helmet)
    this.spray.ride(r,pix,ys,size,reduced)
    this.trail.update(r,view,studio.selected,size,this.ocean.music.arrangement[1])
    this.ocean.reflect(studio.renderer,camera,scene)
    this.silhouette.update(studio.renderer,camera,studio.active,studio.width,studio.height,size/view.worldPerPixel)
    studio.renderer.render(scene,camera)
  }
  project(x:number,y:number) {
    const pt=_v.set(x,y,0).project(this.camera)
    return {x:(.5+.5*pt.x)*this.studio.width,y:(.5-.5*pt.y)*this.studio.height}
  }
}
