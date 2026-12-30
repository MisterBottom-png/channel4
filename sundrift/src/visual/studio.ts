import * as T from 'three'
import { cast, Rider } from './rider.ts'
import { Spray } from './spray.ts'
import { clamp,damp } from '../math.ts'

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
  resolution=1
  private field=5
  private inspecting=false
  private demonstration=-100
  private playing=false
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
    this.demonstration=-100
    this.lastChange=this.elapsed
    if(this.active) this.scene.add(this.active.root)
  }
  inspect(active:boolean){
    this.inspecting=active
    this.demonstration=-100
    this.resize()
  }
  demonstrate(){
    if(!this.inspecting||this.elapsed-this.demonstration<1.6)return
    this.demonstration=this.elapsed
  }
  preview(active:boolean){
    this.playing=active
    this.resize()
  }
  resize() {
    this.width=Math.max(1,window.innerWidth)
    this.height=Math.max(1,Math.round(window.innerHeight*(this.playing&&window.innerWidth<=window.innerHeight?.465:1)))
    this.ratio=this.width/this.height
    this.dpr=Math.min(window.devicePixelRatio || 1,2.0,Math.sqrt(2950000/(this.width*this.height)))
    this.setRatio(1)
    const w=this.width,h=this.height
    const portrait=w<=h
    this.field=portrait?Math.max(4.54/this.ratio,this.inspecting?11.2:8.75):
      Math.max(this.inspecting?5.96:5.35,(this.inspecting?9.28:8.44)/this.ratio)
    const x=portrait?.507:this.inspecting?.732:.724
    const y=portrait?(this.inspecting?.374:.537):(this.inspecting?.669:.656)
    this.cam.aspect=w/h
    this.cam.setViewOffset(w,h,Math.round((.5-x)*w),Math.round((.5-y)*h),w,h)
    this.cam.position.z=this.field/(2*Math.tan(T.MathUtils.degToRad(this.cam.fov/2)))
    this.cam.updateProjectionMatrix()
  }
  setRatio(factor:number) {
    this.resolution=factor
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
    const elapsed=t-this.demonstration
    const example=clamp(elapsed/1.53)
    const leap=Math.sin(example*Math.PI)*(reduced?.26:1)
    const turnTime=clamp((elapsed-.19)/1.15)
    const spin=turnTime>0&&turnTime<1?turnTime:0
    this.active.pose({time:reduced?.65:t,showcase:!spin||reduced,tuck:leap*.34,fly:leap,speed:.43,pulse:this.pulse,pitch:.16,hit:0,trick:reduced?0:spin})
    const root=this.active.root
    root.position.set(-.37*entry,(.061*rise+.025*Math.cos(t*3.1)*wobble+.04*this.pulse)-entry*.18+.41*leap,0)
    root.rotation.set(-.065,this.tilt*(this.inspecting?.89:.24)+.36*entry,(this.ratio<=1?.16:.205)+.022*rise+entry*.13,'ZXY')
    root.scale.setScalar((1-.12*entry-.11*leap)*(this.selected===1?.93:this.selected===2?.94:1))
    this.spray.group.visible=!this.inspecting&&leap<.15
    this.spray.showcase(root,reduced?.6:t,this.height*this.dpr/this.field,this.pulse)
    this.renderer.setClearColor(0,0)
    this.renderer.render(this.scene,this.cam)
  }
}
