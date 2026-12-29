import * as T from 'three'
import { clamp, randomStream } from '../math.ts'
import { SunShadows } from './shadow.ts'
import lighting from '../shaders/light.glsl?raw'
import { BANDS, readSpectrum } from '../spectrum.ts'
import type { Ride } from '../physics.ts'
import type { Rhythm } from '../analysis.ts'
import { datum, type coastline } from './shore.ts'
import { Spindrift } from './spindrift.ts'
import { breakers } from './breakers.ts'
import shore from '../shaders/shore.glsl?raw'
import swell from '../shaders/swell.glsl?raw'
import seaVert from '../shaders/sea.vert?raw'
import seaFrag from '../shaders/sea.frag?raw'

const colors=(deep:string,surf:string,glint:string,tint:number,night:number) => ({
  deep:new T.Color(deep).convertLinearToSRGB(),
  surf:new T.Color(surf).convertLinearToSRGB(),
  glint:new T.Color(glint).convertLinearToSRGB(),tint,night,
})
// In order: dusk, violet, starlight, blue hour, ember, lagoon.
const zones=[
  colors('#041443','#09dbea','#ff6695',0,.01),
  colors('#120e45','#5cabff','#ff45ab',-.45,.22),
  colors('#21124e','#cd70ff','#ff875b',-.9,.43),
  colors('#040d37','#1bdfee','#b565ff',-1.42,.84),
  colors('#260e40','#ff7795','#ffd35d',.13,.14),
  colors('#051d43','#3cfae9','#ff94ce',.48,.21),
]

function noiseTexture() {
  const gen=randomStream(902247)
  const data=new Uint8Array(256*256)
  for(let i=0;i<data.length;i++) data[i]=gen()*256
  const tex=new T.DataTexture(data,256,256,T.RedFormat)
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

const X_COUNT=292
const SAMPLES=2048
const STEP=.25

export interface View {
  height:number
  width:number
  vertical:number
  offset:number
  cameraY:number
  horizon:number
  worldPerPixel:number
  reduced:boolean
  boost:number
  pulse:number
  time:number
  yaw:number
  pitch:number
}

export class Ocean {
  group=new T.Group()
  private profile=new Float32Array(SAMPLES*4)
  private track?:Ride
  private sampled=-1
  private spray=new Spindrift()
  private center=0
  private curve=new T.DataTexture(this.profile,SAMPLES,1,T.RGBAFormat,T.FloatType)
  private mirror=new T.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  private refraction=new T.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  private reflectionCam=new T.PerspectiveCamera()
  shadows=new SunShadows()
  uniforms={
    ...this.shadows.uniforms,
    shoreMap:{value:null as T.Texture|null},shoreRadius:{value:12},waterline:{value:datum},
    shoreBand:{value:[] as T.Vector4[]},barAccent:{value:0},tension:{value:0},lift:{value:0},
    anticipation:{value:0},melodic:{value:0},
    frequencies:{value:new Float32Array(BANDS.length)},
    refraction:{value:this.refraction.texture},screen:{value:new T.Vector2()},
    noiseMap:{value:noiseTexture()},pixel:{value:1},sunDirection:{value:new T.Vector3()},
    reflection:{value:this.mirror.texture},mirrorView:{value:new T.Matrix4()},profileMap:{value:this.curve},
    profile:{value:new T.Vector4()},frustum:{value:new T.Vector3()},
    time:{value:0},travel:{value:0},aspect:{value:1},horizon:{value:.49},energy:{value:.6},bass:{value:0},
    beat:{value:0},treble:{value:0},bloom:{value:0},riderHeight:{value:0},night:{value:0},
    tint:{value:0},meter:{value:6},intensity:{value:1},boost:{value:0},
    surf:{value:new T.Color()},deep:{value:new T.Color()},glint:{value:new T.Color()},
  }

  constructor() {
    this.curve.needsUpdate=true
    const floor=new T.BufferGeometry()
    const vertices=[],groups=[],faces=[]
    const rows=143
    const front=48
    for(let row=-front;row<=rows;row++){
      const u=row/rows
      const depth=u<0?-17.6*(-row/front)**1.62:u*(5.2+20.4/(1.043-u))
      for(let x=0;x<=X_COUNT;x++) {
        vertices.push(2.44*(x/X_COUNT-.5),0,0)
        groups.push(depth)
        const i=(row+front)*(X_COUNT+1)+x, j=i+X_COUNT+1
        if(row<rows && x<X_COUNT)faces.push(i,i+1,j,j,i+1,j+1)
      }
    }
    floor.setIndex(faces)
    floor.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    floor.setAttribute('row',new T.Float32BufferAttribute(groups,1))
    const sea=new T.Mesh(floor,new T.ShaderMaterial({
      vertexShader:shore+swell+seaVert,fragmentShader:lighting+shore+seaFrag,uniforms:this.uniforms,side:T.DoubleSide
    }))
    sea.frustumCulled=false
    sea.renderOrder=10
    this.group.add(sea,this.spray.points)
  }

  setShore(map:ReturnType<typeof coastline>){
    this.uniforms.shoreMap.value=map.texture
    this.uniforms.shoreRadius.value=map.maxDist
    this.uniforms.shoreBand.value=map.ranges
    this.group.add(breakers(map.jets,this))
  }

  update(r:Ride,frame:View,beat:Rhythm) {
    const u=this.uniforms
    const {width:w,vertical:ys}=frame
    u.time.value=frame.time
    readSpectrum(r.chart.spectrum,frame.time,u.frequencies.value)
    u.travel.value=r.worldX
    u.beat.value=frame.pulse
    u.bass.value=beat.bass
    u.energy.value=beat.energy
    u.treble.value=beat.sparkle
    u.intensity.value=frame.reduced?.32:1
    u.barAccent.value=beat.strong*u.intensity.value
    u.tension.value=beat.tension
    u.lift.value=beat.release
    u.anticipation.value=beat.anticipation
    u.melodic.value=beat.contour
    u.bloom.value=frame.reduced?0:Math.max(.45*beat.release,Math.exp(-2.6*(r.time-r.lastDrop)))
    u.boost.value=frame.boost
    u.meter.value=beat.period*r.course.timeline(r.time).pace
    u.aspect.value=w/frame.height
    u.horizon.value=frame.horizon
    u.riderHeight.value=r.height
    const choose=(k:number) => {
      if(k<=0)return zones[0]
      const entry=r.chart.sections[k]
      if(entry.energy<.38 || entry.bass<.17) return zones[3]
      return zones[1+(k+Math.abs(r.chart.seed%5)+Number(entry.launch))%5]
    }
    const a=choose(r.section-1),b=choose(r.section)
    const q=clamp((r.time-r.chart.sections[r.section].start)/1.52)
    const mix=q*q*(3-2*q)
    u.night.value=T.MathUtils.lerp(a.night,b.night,mix)
    u.tint.value=T.MathUtils.lerp(a.tint,b.tint,mix)+u.intensity.value*(beat.contour*.075-beat.tension*.098+beat.anticipation*.12)
    for (const key of ['surf','deep','glint'] as const) u[key].value.lerpColors(a[key],b[key],mix)
    // Sample the same moving knots used for collisions. The profile lives
    // in the tide frame while reflection, shore and chop live in world space.
    if(r!==this.track||this.sampled!==r.time) {
      this.sampled=r.time
      this.track=r
      this.center=Math.round(r.x/STEP)*STEP
      for(let i=0;i<SAMPLES;i++){
        const absolute=this.center+(i-SAMPLES*.5)*STEP
        const h=r.course.at(absolute)
        this.profile[i*4]=h.y
        this.profile[i*4+1]=h.slope
        this.profile[i*4+2]=h.arc.dy>0?h.progress:1-h.progress
        this.profile[i*4+3]=h.velocity
      }
      this.curve.needsUpdate=true
      this.spray.update(r,frame,beat)
    }
    u.profile.value.set(this.center-STEP*SAMPLES*.5-r.x,STEP,SAMPLES-1,w)
    u.frustum.value.set(.445*w/frame.height,frame.yaw,ys)
  }

  /** Render the actual islands and sky from a second viewpoint mirrored below
   * the mean sea level. The surface shader then distorts the image with swell. */
  reflect(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,scene:T.Scene) {
    this.shadows.update(renderer,scene,this.uniforms.travel.value,this.uniforms.time.value)
    const target=this.mirror
    const w=renderer.domElement.width,h=renderer.domElement.height
    const scale=Math.min(.43,790/Math.max(w,h))
    const width=Math.max(16,Math.round(w*scale)),height=Math.max(16,Math.round(h*scale))
    if(width!==target.width||height!==target.height)target.setSize(width,height)
    this.uniforms.pixel.value=Math.min(2.5,h/670)
    const cam=this.reflectionCam
    cam.position.copy(camera.position)
    cam.position.y=-cam.position.y
    cam.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ')
    cam.projectionMatrix.copy(camera.projectionMatrix)
    cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    cam.layers.set(1)
    cam.updateMatrixWorld(true)
    this.uniforms.mirrorView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    renderer.setRenderTarget(target)
    renderer.render(scene,cam)
    // Only the creatures and air bubbles below the crest contribute to this
    // pass. Looking through the water bends their outlines with its normals.
    const subsurface=this.refraction
    const k=Math.min(.71,1190/Math.max(w,h))
    const sw=Math.max(16,Math.round(w*k)),sh=Math.max(16,Math.round(h*k))
    if(sw!==subsurface.width||sh!==subsurface.height)subsurface.setSize(sw,sh)
    this.uniforms.screen.value.set(w,h)
    const previous=scene.background
    scene.background=null
    renderer.setRenderTarget(subsurface)
    const mask=camera.layers.mask
    camera.layers.set(2)
    renderer.render(scene,camera)
    camera.layers.mask=mask
    scene.background=previous
    renderer.setRenderTarget(null)
  }
}
