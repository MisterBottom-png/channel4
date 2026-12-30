import * as T from 'three'
import { clamp } from '../math.ts'
import type { Ride } from '../physics.ts'
import type { View } from './ocean.ts'
import { cast, trickTurn } from './rider.ts'

const trailVertex=/* glsl */`
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const trailFragment=/* glsl */`
  varying vec2 coord;
  uniform vec3 tint;
  uniform vec3 core;
  uniform float t;
  uniform float style;
  uniform float intensity;
  void main(){
    float u=coord.x;
    float y=(coord.y-.5)*2.;
    float fade=(1.-smoothstep(.0,1.,u));
    float flow=u*24.-t*9.;
    float line=y+(.019+.12*u)*sin(flow*.66)+.038*sin(flow+1.6);
    float strand=abs(line+.052*sin(5.*flow)*u);
    float mainJet=exp(-strand*10.)+.27*exp(-abs(line)*3.2);
    float lip=(1.-smoothstep(.01,.055,abs(line-.265+.14*cos(flow*.32))));
    float fil=exp(-abs(line+.32+.1*sin(flow*.59))*42.)*.52;
    float tail=exp(-u*3.35);
    float colorT=mix(0.,1.,smoothstep(.012,.28,strand));
    vec3 col=mix(core,tint,colorT);
    vec3 light=mix(tint,col,tail*.45+.55);
    light+=vec3(.62,.67,.68)*exp(-strand*20.)*tail;
    float a=(mainJet+lip*.28+fil)*fade*intensity;
    if(style>.5&&style<1.5){
      float split=.31*sin(14.*u-5.7*t)*smoothstep(0.,.26,u);
      float braid=exp(-abs(abs(y)-abs(split))*24.);
      float stars=pow(max(0.,sin(46.*u-3.*t)),18.);
      a=(.41*mainJet+.89*braid+stars*exp(-abs(y)*6.))*fade*intensity;
      light=mix(tint,core,clamp(.4+.4*sin(9.*u-4.*t)+stars,.0,1.));
    }else if(style>1.5){
      float wake=abs(y)-(.25+.063*sin(flow));
      float ripples=exp(-31.*abs(wake));
      float comb=pow(.5+.5*cos(flow*1.7+.3),4.)*exp(-2.87*abs(y));
      light=mix(tint,core,ripples+.17*comb);
      a=(.42*mainJet+.88*ripples+.5*comb)*fade*intensity;
    }
    gl_FragColor=vec4(light, clamp(a,0.,1.));
  }`

const SEGMENTS=83
const toDisplay=(h:string)=>new T.Color(h).convertLinearToSRGB()
const turn=new T.Quaternion(), pitch=new T.Euler()
const point=new T.Vector3(),previous=new T.Vector3()

/** Exhaust exists only in free flight. Stop the strip at the last contact
 * sample so a fresh takeoff can never join the tail of a previous jump. */
export class AirTrail {
  group=new T.Group()
  private position=new T.BufferAttribute(new Float32Array((SEGMENTS+1)*6),3).setUsage(T.DynamicDrawUsage)
  private uv=new T.BufferAttribute(new Float32Array((SEGMENTS+1)*4),2).setUsage(T.DynamicDrawUsage)
  private tint={value:new T.Color()}
  private core={value:new T.Color()}
  private clock={value:0}
  private power={value:1}
  private style={value:0}
  private flare:T.Mesh
  private rider=-1
  private geo=new T.BufferGeometry()
  constructor() {
    const idx=[]
    for(let i=0;i<SEGMENTS;i++){
      const n=i*2
      idx.push(n,n+1,n+3,n,n+3,n+2)
    }
    const geo=this.geo
    geo.setIndex(idx)
    geo.setAttribute('position',this.position)
    geo.setAttribute('uv',this.uv)
    const material=new T.ShaderMaterial({
      vertexShader:trailVertex,fragmentShader:trailFragment,
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
      uniforms:{t:this.clock,style:this.style,tint:this.tint,core:this.core,intensity:this.power}
    })
    material.forceSinglePass=true
    const wake=new T.Mesh(geo,material)
    wake.frustumCulled=false
    this.flare=new T.Mesh(new T.PlaneGeometry(1.75,1.04),new T.ShaderMaterial({
      uniforms:{core:this.core,tint:this.tint,power:this.power},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:trailVertex,fragmentShader:`
        uniform vec3 core;uniform vec3 tint;uniform float power;varying vec2 coord;
        void main(){
          vec2 uv=coord*2.-1.;
          float d=length(uv);
          float a=exp(-d*5.)*1.5+exp(-abs(uv.y)*40.)*exp(-abs(uv.x)*2.8)*.72;
          vec3 color=mix(core,tint,smoothstep(.03,.5,d));
          gl_FragColor=vec4(color+max(0.,.66-d*2.1),a*power*(1.-smoothstep(.86,1.,d)));
        }`
    }))
    this.group.add(wake,this.flare)
    this.group.visible=false
  }
  color(i:number) {
    if(this.rider===i)return
    this.rider=this.style.value=i
    this.tint.value.copy(toDisplay(cast[i].trail))
    this.core.value.copy(toDisplay(cast[i].core))
  }
  update(r:Ride,v:View,index:number,size:number,glide=0) {
    this.group.visible=!r.grounded
    if(r.grounded)return
    this.color(index)
    this.clock.value=r.time
    this.power.value=(1.61+.82*v.boost+.2*v.pulse+.44*glide)*(v.reduced?.56:1)
    const lift=r.lifting?v.flight:0
    const limit=Math.min(SEGMENTS,Math.round((48+v.boost*25+35*lift+13*glide)*(v.reduced?.62:1)))
    let count=0
    while(count<Math.min(limit,r.history.count) && !r.history.recent(count).grounded)count++
    const width=.53*size*(1+.48*v.boost+.83*lift+.23*r.momentum+.23*glide)
    for(let i=0;i<count;i++){
      const m=r.history.recent(i)
      const u=i/Math.max(1,count-1)
      const angle=Math.atan(Math.tan(m.angle)*v.vertical/r.waveScale)
      const progress=!v.reduced&&m.trickTime<.72?clamp(m.trickTime/.72):0
      point.set(-1.658,-1.117,.064).applyQuaternion(trickTurn(index,progress,turn))
      point.y+=1.02
      point.multiplyScalar(size).applyEuler(pitch.set(-.04,-.069,angle,'ZXY'))
      point.x+=(m.x-r.x)*r.waveScale
      point.y+=m.y*v.vertical+.397*size+.045*Math.sin(m.time*9.3)
      point.z+=.15
      if(i===0)this.flare.position.copy(point)
      const dx=i?point.x-previous.x:-Math.cos(angle)
      const dy=i?point.y-previous.y:-Math.sin(angle)
      const factor=width*(.69+.38*u)/Math.max(.0001,Math.hypot(dx,dy))
      const x=dy*factor,y=-dx*factor
      this.position.setXYZ(i*2,point.x-x,point.y-y,point.z)
      this.position.setXYZ(i*2+1,point.x+x,point.y+y,point.z)
      this.uv.setXY(i*2,u,0)
      this.uv.setXY(i*2+1,u,1)
      previous.copy(point)
    }
    this.geo.setDrawRange(0,Math.max(0,count-1)*6)
    this.position.needsUpdate=this.uv.needsUpdate=true
  }
}
