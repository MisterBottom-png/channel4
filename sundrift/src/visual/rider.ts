import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import vertexShader from '../shaders/suit.vert?raw'
import fragmentShader from '../shaders/suit.frag?raw'
import sol from '../../assets/sol.glb?url'
import nyx from '../../assets/nyx.glb?url'
import kai from '../../assets/kai.glb?url'
import { clamp, lerp, smooth, TAU } from '../math.ts'

export const cast=[
  {name:'Sol', url:sol, board:'Corona',trick:'Solar flip',type:'Sunbird',bio:'Sol spreads a pair of solar wings and rolls forward through a trail of sparks.', color:'#ff8438', core:'#fff6a2', trail:'#ff522a'},
  {name:'Nyx', url:nyx, board:'Eclipse',trick:'Fox spin',type:'Night fox',bio:'Nyx tucks into a flat spin, twisting three glowing tails through a ribbon of starlight.', color:'#ff5ed2', core:'#fff5ff', trail:'#ae35ff'},
  {name:'Kai', url:kai, board:'Riptide',trick:'Tidal roll',type:'Reef shark',bio:'Kai gets low over twin water jets and throws a corkscrew through a turquoise wake.', color:'#41f4f4', core:'#e3ffb0', trail:'#08e0ed'},
] as const

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const turn=(x:number,y:number,z:number)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'ZYX'))
function direct(dir:T.Vector3,normal:T.Vector3) {
  const up=dir.clone().normalize().negate()
  const right=up.clone().cross(normal).normalize()
  const front=right.clone().cross(up)
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front))
}

const spinEuler=new T.Euler()
/** Shared by the rig and the board-mounted exhaust nozzle. */
export function trickTurn(index:number,progress:number,dst:T.Quaternion) {
  const spin=smooth(0,1,progress)
  const flip=Math.sin(spin*Math.PI)
  const angle=spin*TAU
  const roll=index===2?-angle:flip*(index===1?-.42:-.25)
  const yaw=-.09+(index===1?angle:index===2?-.83*flip:.34*flip)
  const turn=index===0?-angle:index===1?-.24*flip:angle
  return dst.setFromEuler(spinEuler.set(roll,yaw,turn,'ZYX'))
}

export interface Pose {
  time:number
  tuck:number
  fly:number
  flight?:number
  speed:number
  pulse:number
  hit:number
  pitch:number
  trick:number
  showcase:boolean
  portrait?:boolean
}

export class Rider {
  readonly index:number
  readonly root=new T.Group()
  readonly rig:T.Object3D
  readonly maskPass={value:false}
  private part:Record<string,T.Mesh>={}
  private paint:T.ShaderMaterial
  private scarf:T.ShaderMaterial
  private glass:T.ShaderMaterial
  private hip = new T.Vector3()
  private constructor(index:number,rig:T.Object3D) {
    this.index=index
    this.rig=rig
    this.root.add(rig)
    const style=cast[index]
    const edge=new T.Color(style.trail).convertLinearToSRGB()
    this.paint=new T.ShaderMaterial({
      vertexShader,fragmentShader,side:T.DoubleSide,
      uniforms:{time:{value:0}, wind:{value:0},velocity:{value:1},pulse:{value:0},closeup:{value:1},edge:{value:edge},blink:{value:0},style:{value:index}}
    })
    this.glass=this.paint.clone()
    this.scarf=this.paint.clone()
    this.scarf.uniforms.wind.value=1
    for(const mat of [this.paint,this.scarf,this.glass])mat.uniforms.maskPass=this.maskPass
    this.rig.traverse(p=>{
      if(!(p instanceof T.Mesh))return
      const name=p.name.substring(style.name.length)
      this.part[name]=p
      p.material.dispose()
      p.material=name==='Scarf'?this.scarf:name==='Helmet'?this.glass:this.paint
      p.frustumCulled=false
    })
  }
  static async load(index:number) {
    const data=await new GLTFLoader().loadAsync(cast[index].url)
    return new Rider(index,data.scene.getObjectByName(cast[index].name)!)
  }
  get helmet(){return this.part.Helmet}
  pose(state:Pose) {
    const {index:i,part:p}=this
    const {time:t,fly,tuck,speed,pulse,hit,pitch,showcase,portrait}=state
    const flight=(state.flight??0)*fly
    const cycle=t*(i===0?2.36:i===1?2.93:1.88)+i
    const wave=Math.sin(cycle)
    const wink=portrait?0:Math.pow(Math.max(0,Math.cos(t*1.35+2.25+i*1.3)),378)
    this.glass.uniforms.blink.value=.91*wink
    for (const mat of [this.paint,this.scarf,this.glass]) {
      mat.uniforms.time.value=t
      mat.uniforms.velocity.value=speed
      mat.uniforms.pulse.value=pulse
      mat.uniforms.closeup.value=showcase?1:0
    }
    const spin=smooth(0,1,state.trick)
    const flip=Math.sin(spin*Math.PI)
    const crouch=clamp(.32*tuck+.18*hit+.19*flip,0,.405)
    const poseLift=showcase ? .045*wave : fly*(.094+.062*Math.cos(t*3.1))
    const stance=i===2?-.109:i===1?-.052:0
    this.hip.set(-.215-crouch*.43+(showcase?-.037:0)+stance*.52,(showcase?.927:1.05)+poseLift-crouch+stance,0)
    if(portrait) this.hip.set(0,.955,0)
    const hipTwist=turn(0,.29+i*.034,0)
    p.Pelvis.position.copy(this.hip)
    p.Pelvis.quaternion.copy(hipTwist)
    // The upper rig leans into the hill while its visor follows the horizon.
    const base=i===2?-.65:i===1?-.52:-.37
    const lean=portrait?-.12:(showcase?[-.65,-.48,-.76][i]:base-tuck*.46+.122*fly+.09*flight-.207*hit+.063*wave)
    const chest=p.Chest
    chest.position.copy(this.hip)
    chest.quaternion.copy(turn(.13+.12*tuck,.24+.039*wave,lean+.031*wave))
    const look=portrait?.38:(showcase?(i===0?1.03:.78):.88)+Math.sin(.68*cycle)*.093+i*.028
    const head=turn(.068+.16*tuck+.071*hit,look,portrait?-.095:(showcase?-.32:-.11)-.175*tuck-.26*pitch+.032*wave)
    p.Helmet.quaternion.copy(chest.quaternion).invert().multiply(head)
    const nyx=i===1,kai=i===2
    p.Scarf.position.copy((nyx?v(-.19,.08,-.14):v(-.206,.75,-.088)).applyQuaternion(chest.quaternion).add(this.hip))
    p.Scarf.quaternion.copy(turn(.09+.26*fly*wave,.013,nyx?-.18-.27*fly-.37*tuck-.43*pitch+.14*wave:
      (showcase?-.33:-.19)-.68*pitch+.081*wave))
    p.Helmet.scale.setScalar(kai?1.035:nyx?1.018:1)
    p.Chest.scale.set(kai?1.14:nyx?.917:1,kai?1.031:nyx?.942:1,kai?1.14:nyx?.942:1)
    for (const s of [-1,1]) {
      const side=s>0?'L':'R'
      if(i===0){
        const wing=p['Wing'+side]
        const spread=(showcase?.79:fly)*(1-.81*tuck)
        wing.position.copy(v(.06,.537,s*.17-.23).applyQuaternion(chest.quaternion).add(this.hip))
        wing.quaternion.copy(turn(s*(.19+.23*spread),s*(.12+.55*spread),
          -.36-.65*spread+.48*tuck+.095*wave-.24*pitch))
        wing.scale.setScalar(.55+.57*spread+.38*flight)
      }else if(nyx){
        const flick=.17*Math.pow(Math.max(0,Math.sin(t*2.7+.23*s)),21)
        p['Ear'+side].quaternion.copy(turn(-.22-.69*tuck-.24*flip+flick,.11*s,
          s*(-.265-.084*wave+.2*fly+.085*tuck)))
      }
      const sleeve=p['Sleeve'+side], fore=p['Cuff'+side], palm=p['Glove'+side]
      const bias=Math.sin(cycle*.97+s)*.07
      const highArm=s>0
      let upperDir:T.Vector3,foreDir:T.Vector3
      if (highArm) {
        upperDir=v(.42+.15*fly-.23*tuck,-.40+.24*fly+bias-.14*hit,.091)
        foreDir=v(.451,-.174+.38*fly+.09*wave,.264)
        if(showcase) {
          upperDir=v(.30,-.57+wave*.04,.07)
          foreDir=v(.52,-.107+.135*wave,.28)
          if(i===1) { upperDir.y=-.32; foreDir.y=.25+.11*wave }
          if(i===2) { upperDir.x=.51; foreDir.y=-.33+.061*wave }
        }
      } else {
        upperDir=v(-.54,-.27+.32*fly+.29*tuck+bias,.016)
        foreDir=v(-.54,-.215+.43*fly+.32*tuck-.13*wave,.24)
        if(showcase) {
          upperDir=v(-.62,.043+.083*wave,.09)
          foreDir=v(-.43,-.14+.068*wave,.36)
          if(i===1){upperDir.y=.14;foreDir.y=.27}
          if(i===2){upperDir.y=-.13;foreDir.y=-.24}
        }
      }
      // Character-specific balance poses, also used in the hangar.
      if(nyx){
        upperDir.z+=.13*s
        upperDir.y+=s>0?-.15*fly:.23*fly
        foreDir.y+=s>0?.16*wave-.31*flip:.38*fly-.19*tuck
        foreDir.z-=.18*fly
        if(showcase&&s>0){upperDir.y=-.32+.086*wave;foreDir.x=.56;foreDir.y=.021+.114*wave}
      } else if(kai){
        upperDir.y-=s>0?.12:.024
        foreDir.y+=s>0?.11+.27*fly:-.21
        foreDir.z+=.17
        if(showcase&&s<0)foreDir.y=.19
      } else{
        upperDir.y+=.21*fly
        foreDir.y+=.27*fly
      }
      upperDir.y+=flight*(s>0?.16:.23)
      upperDir.z+=flight*s*.25
      foreDir.y+=flight*(s>0?.061:-.143)
      upperDir.y-=flip*.38
      foreDir.y-=flip*.52
      foreDir.x=lerp(foreDir.x,-foreDir.x,flip)
      const upper=direct(upperDir,v(s*.1,0,1))
      const lower=direct(foreDir,v(s*.17,.46*s,1))
      sleeve.quaternion.copy(chest.quaternion).invert().multiply(upper)
      fore.quaternion.copy(upper).invert().multiply(lower)
      palm.quaternion.copy(turn(-.22+.1*wave,.27*s,.19*s-.08*wave))
      const boot=p['Boot'+side]
      const thigh=p['Thigh'+side],shin=p['Shin'+side]
      const from=v(.155*s,-.028,0).applyQuaternion(hipTwist).add(this.hip)
      const axis=boot.position.clone().sub(from)
      const d=clamp(axis.length(),.082,1.159)
      axis.normalize()
      const pole=v(.78*s+.34,-.03,.86).normalize()
      const kneeAxis=pole.clone().addScaledVector(axis,-axis.dot(pole)).normalize()
      const along=(d*d+.596**2-.564**2)/(2*d)
      const knee=from.clone().addScaledVector(axis,along).addScaledVector(kneeAxis,Math.sqrt(Math.max(0,.596**2-along**2)))
      thigh.position.copy(from)
      thigh.quaternion.copy(direct(knee.clone().sub(from),pole))
      shin.quaternion.copy(thigh.quaternion).invert().multiply(direct(boot.position.clone().sub(knee),pole))
    }
    // Rotate about the centre of mass during tricks, rather than around the board.
    if(showcase&&!state.trick)this.rig.quaternion.copy(turn(.029+.037*wave,portrait?0:-.212-.046*wave,0))
    else trickTurn(i,state.trick,this.rig.quaternion)
    this.rig.position.set(0,1.02,0).sub(v(0,1.02,0).applyQuaternion(this.rig.quaternion))
  }
  /** Portraits are rendered from the actual helmet meshes by the same shaders. */
  portrait(renderer:T.WebGLRenderer, target:HTMLCanvasElement) {
    const scene=new T.Scene()
    scene.add(this.root)
    this.pose({time:0,tuck:0,fly:0,speed:0,pulse:.25,hit:0,pitch:0,trick:0,showcase:true,portrait:true})
    this.root.position.set(0,0,0)
    this.root.scale.setScalar(1)
    this.root.rotation.set(0,0,0)
    this.root.updateMatrixWorld(true)
    const center=this.part.Helmet.getWorldPosition(new T.Vector3())
    const radius=this.index===0?.97:this.index===1?1.1:1.155
    const cam=new T.OrthographicCamera(-radius,radius,.98*radius,-.914*radius,.1,10)
    cam.position.set(center.x-.028,center.y,4.4)
    renderer.setSize(300,284,false)
    renderer.setClearColor(0,0)
    renderer.render(scene,cam)
    target.width=300;target.height=284
    target.getContext('2d')!.drawImage(renderer.domElement,0,0,300,284)
    scene.remove(this.root)
  }
}
