import * as T from 'three'
import { cast, Rider } from './rider.ts'
import { Spray } from './spray.ts'
import { damp } from '../math.ts'

/** One shared WebGL context drives the rider portraits, hangar and the course. */
export class Studio {
  renderer:T.WebGLRenderer
  riders:Rider[]=[]
  selected=0
  width=1
  height=1
  ratio=1
  private scene=new T.Scene()
  private cam=new T.PerspectiveCamera(32,1,.1,80)
  private lastChange=-10
  private elapsed=0
  private pulse=0
  private tilt=0
  private dpr=1
  private field=5
  private spray=new Spray()
  constructor(canvas:HTMLCanvasElement) {
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
    this.renderer.setClearColor(0,0)
    this.renderer.outputColorSpace=T.SRGBColorSpace
    this.scene.add(this.spray.group)
  }
  async prepare(thumbs:HTMLCanvasElement[]) {
    this.riders=await Promise.all(cast.map((_,i)=>Rider.load(i)))
    this.renderer.setPixelRatio(1)
    this.riders.forEach((rider,i)=>rider.portrait(this.renderer,thumbs[i]))
    this.choose(this.selected)
    this.resize()
  }
  get active() { return this.riders[this.selected] }
  choose(i:number) {
    if(this.active) this.active.root.removeFromParent()
    this.selected=i
    this.lastChange=this.elapsed
    if(this.active) this.scene.add(this.active.root)
  }
  resize() {
    this.width=Math.max(1,window.innerWidth)
    this.height=Math.max(1,window.innerHeight)
    this.ratio=this.width/this.height
    this.dpr=Math.min(window.devicePixelRatio || 1,2.0,Math.sqrt(2950000/(this.width*this.height)))
    this.setRatio(1)
    const w=this.width,h=this.height
    const portrait=w<=h
    this.field=portrait?Math.max(4.4/this.ratio,7.06):Math.max(4.98,7.83/this.ratio)
    const x=portrait?.51:.727
    const y=portrait?.425:.643
    this.cam.aspect=w/h
    this.cam.setViewOffset(w,h,Math.round((.5-x)*w),Math.round((.5-y)*h),w,h)
    this.cam.position.z=this.field/(2*Math.tan(T.MathUtils.degToRad(this.cam.fov/2)))
    this.cam.updateProjectionMatrix()
  }
  setRatio(factor:number) {
    this.renderer.setPixelRatio(this.dpr*factor)
    this.renderer.setSize(this.width,this.height,false)
  }
  home(dt:number, pulse=0, reduced=false, turn=0) {
    if(!this.active) return
    if(this.active.root.parent!==this.scene)this.scene.add(this.active.root)
    const t=this.elapsed+=dt
    const wobble=reduced?0:1
    const rise=Math.sin(t*2.15)*wobble
    this.pulse=damp(this.pulse,pulse,17,dt)
    this.tilt=damp(this.tilt,turn,5.1,dt)
    const entry=Math.exp(-9*(t-this.lastChange))*wobble
    this.active.pose({time:reduced?.65:t,showcase:true,tuck:0,fly:0,speed:.43,pulse:this.pulse,pitch:.16,hit:0,trick:0})
    const root=this.active.root
    root.position.set(-.37*entry,(.061*rise+.025*Math.cos(t*3.1)*wobble+.04*this.pulse)-entry*.18,0)
    root.rotation.set(-.065,this.tilt*.24+.42*entry,(this.ratio<=1?.16:.205)+.022*rise+entry*.13,'ZXY')
    root.scale.setScalar(1-.12*entry)
    this.spray.showcase(root,reduced?.6:t,this.height*this.dpr/this.field,this.pulse)
    this.renderer.setClearColor(0,0)
    this.renderer.render(this.scene,this.cam)
  }
}
