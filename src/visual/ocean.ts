import * as T from 'three'
import { clamp, randomStream, lerp, smooth } from '../math.ts'
import { worldFor, biomes, type World } from './world.ts'
import type { Direction } from './staging.ts'
import { Resonance } from './resonance.ts'
import { SunShadows } from './shadow.ts'
import mist from '../shaders/mist.glsl?raw'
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

function illumination(world:World) {
  const basis=biomes[world.coast].swatch
  return world.passages.map(p=>{
    const alt=biomes[p.habitat].swatch
    const light=basis.map((v,i)=>{
      const color=new T.Color(v).convertLinearToSRGB()
      const pigment=new T.Color(alt[i]).convertLinearToSRGB()
      // Let a second habitat tint the scene without washing a cold night
      // sky into a warm sunset halfway through the route.
      const distance=Math.abs(biomes[world.coast].night-biomes[p.habitat].night)
      const depth=i===5?.47:i===2||i===3?.73:.64
      return color.lerp(pigment,p.blend*depth*(1-.63*distance))
        .offsetHSL(world.hue*.24+p.tint*.11,0,0)
        .multiplyScalar(clamp(.93+p.bright*.16+.083*Number(p.launch)+(i<3?.24*(p.bright-.5):0),.67,1.21))
    })
    const [zenith,midSky,horizonColor,keyLight,surf,deep,glint]=light
    return {...p,zenith,midSky,horizonColor,keyLight,deep,surf,glint}
  })
}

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
  stage:Direction
  height:number
  width:number
  vertical:number
  offset:number
  cameraY:number
  horizon:number
  worldPerPixel:number
  reduced:boolean
  boost:number
  flight:number
  pulse:number
  time:number
  tangent:number
  heading:number
  left:number
  right:number
  yaw:number
  pitch:number
}

export class Ocean {
  group=new T.Group()
  private floor=new T.BufferGeometry()
  private full=0
  private light=0
  private quality=1
  private profile=new Float32Array(SAMPLES*4)
  private track?:Ride
  private sampled=-1
  private skies?:ReturnType<typeof illumination>
  private habitat?:World
  private jets?:ReturnType<typeof breakers>
  private spray=new Spindrift()
  private center=0
  private curve=new T.DataTexture(this.profile,SAMPLES,1,T.RGBAFormat,T.FloatType)
  private mirror=new T.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  private refraction=new T.WebGLRenderTarget(1,1,{depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  private reflectionCam=new T.PerspectiveCamera()
  readonly music=new Resonance()
  private rockLights={
    coastalBands:{value:this.music.bands},
    coastalTone:{value:this.music.tone},
    coastalFront:{value:this.music.front},
    coastalScore:{value:this.music.arrangement},
    coastalPhrase:{value:0},
    coastalMotion:{value:1},
    coastalTime:{value:0},
  }
  shadows=new SunShadows(this.rockLights)
  uniforms={
    ...this.shadows.uniforms,...this.rockLights,
    shoreMap:{value:null as T.Texture|null},shoreRadius:{value:12},waterline:{value:datum},
    shorePages:{value:[] as T.Vector2[]},shoreBand:{value:[] as T.Vector4[]},barAccent:{value:0},tension:{value:0},lift:{value:0},
    anticipation:{value:0},melodic:{value:0},
    flight:{value:new T.Vector4()},ramp:{value:new T.Vector4()},
    atmosphere:{value:new T.Vector4()},vista:{value:new T.Vector4()},skyDetail:{value:1},
    occasion:{value:new T.Vector4()},landmark:{value:new T.Vector3()},
    frequencies:{value:new Float32Array(BANDS.length)},songLine:{value:this.music.skyline},
    refraction:{value:this.refraction.texture},screen:{value:new T.Vector2()},displayScale:{value:1},
    noiseMap:{value:noiseTexture()},pixel:{value:1},sunDirection:{value:new T.Vector3()},
    reflection:{value:this.mirror.texture},mirrorView:{value:new T.Matrix4()},profileMap:{value:this.curve},
    routeFrame:{value:new T.Vector3()},profile:{value:new T.Vector4()},frustum:{value:new T.Vector3()},
    time:{value:0},travel:{value:0},aspect:{value:1},horizon:{value:.49},energy:{value:.6},bass:{value:0},
    beat:{value:0},treble:{value:0},bloom:{value:0},riderHeight:{value:0},night:{value:0},
    zenith:{value:new T.Color()},midSky:{value:new T.Color()},horizonColor:{value:new T.Color()},
    keyLight:{value:new T.Color()},climate:{value:new T.Vector4()},orbit:{value:new T.Vector4()},
    weather:{value:new T.Vector4()},tideProgress:{value:0},wind:{value:0},
    tint:{value:0},intensity:{value:1},boost:{value:0},
    surf:{value:new T.Color()},deep:{value:new T.Color()},glint:{value:new T.Color()},
  }

  constructor() {
    this.curve.needsUpdate=true
    const floor=this.floor
    const vertices=[],groups=[],faces=[]
    const rows=143
    const front=54
    for(let row=-front;row<=rows;row++){
      const u=row/rows
      // The near rows use a fraction of the eye distance in sea.vert.
      const depth=u<0?-Math.pow(-row/front,1.62):u*(5.2+20.4/(1.043-u))
      for(let x=0;x<=X_COUNT;x++) {
        vertices.push(2.44*(x/X_COUNT-.5),0,0)
        groups.push(depth)
        const i=(row+front)*(X_COUNT+1)+x, j=i+X_COUNT+1
        if(row<rows && x<X_COUNT)faces.push(i,i+1,j,j,i+1,j+1)
      }
    }
    // Switch between two ranges of the same index buffer. Preserve every
    // profile sample at the surfing plane in both ranges. No hot allocations.
    this.full=faces.length
    for(let row=0;row<rows+front;){
      const step=Math.abs(row-front)<12?1:Math.min(2,rows+front-row)
      for(let x=0;x<X_COUNT;x++){
        const a=row*(X_COUNT+1)+x, b=a+step*(X_COUNT+1)
        faces.push(a,a+1,b,b,a+1,b+1)
      }
      row+=step
    }
    this.light=faces.length-this.full
    floor.setIndex(faces)
    floor.setDrawRange(0,this.full)
    floor.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    floor.setAttribute('row',new T.Float32BufferAttribute(groups,1))
    const sea=new T.Mesh(floor,new T.ShaderMaterial({
      vertexShader:shore+swell+seaVert,fragmentShader:lighting+mist+shore+seaFrag,uniforms:this.uniforms,side:T.DoubleSide
    }))
    sea.frustumCulled=false
    sea.renderOrder=10
    this.group.add(sea,this.spray.points)
  }

  setDetail(ratio:number){
    this.quality=ratio>=.96?1:ratio>=.76?.78:.6
    this.uniforms.skyDetail.value=this.quality
    if(this.quality<.76)this.floor.setDrawRange(this.full,this.light)
    else this.floor.setDrawRange(0,this.full)
  }

  setShore(map:ReturnType<typeof coastline>){
    if(this.jets){
      this.jets.removeFromParent()
      this.jets.geometry.dispose()
      this.jets.material.dispose()
      this.uniforms.shoreMap.value?.dispose()
    }
    this.shadows.invalidate()
    this.uniforms.shoreMap.value=map.texture
    this.uniforms.shoreRadius.value=map.maxDist
    this.uniforms.shoreBand.value=map.ranges
    this.uniforms.shorePages.value=map.pages
    this.group.add(this.jets=breakers(map.jets,this))
  }

  update(r:Ride,frame:View,beat:Rhythm) {
    const u=this.uniforms
    const {width:w,vertical:ys}=frame
    const cue=frame.stage
    u.occasion.value.set(cue.gather,cue.release,cue.age,cue.strength)
    const age=frame.time-r.lastDrop,land=frame.time-r.lastLiftLand
    const flash=frame.reduced?0:smooth(0,.115,age)*(1-smooth(.16,1.22,age))
    u.flight.value.set(frame.flight,flash,Math.min(8,age),frame.reduced?10:Math.min(10,land))
    u.landmark.value.set((cue.x-r.routeX-24)*r.stretch+24,cue.y,cue.z)
    u.time.value=frame.time
    u.coastalPhrase.value=this.music.read(r.chart,frame.time,beat,frame.reduced).contour
    u.coastalMotion.value=frame.reduced?0:1
    u.coastalTime.value=frame.time
    readSpectrum(r.chart.spectrum,frame.time,u.frequencies.value)
    u.travel.value=r.worldX
    // The musical atlas is fixed in score distance. Convert it back to
    // metres in every pass, including the coast cut and its breaking foam.
    u.routeFrame.value.set(r.routeX,r.stretch,r.waveScale)
    this.jets?.follow(r.routeX)
    u.beat.value=frame.pulse
    u.bass.value=beat.bass
    u.energy.value=beat.energy
    u.treble.value=beat.sparkle
    u.intensity.value=frame.reduced?.32:1
    u.barAccent.value=frame.reduced?0:beat.strong
    u.tension.value=beat.tension
    u.lift.value=beat.release
    u.anticipation.value=beat.anticipation
    u.melodic.value=beat.contour
    u.bloom.value=frame.reduced?0:Math.max(.19*beat.release,cue.release)
    u.boost.value=frame.boost
    u.aspect.value=w/frame.height
    u.horizon.value=frame.horizon
    u.riderHeight.value=r.height
    const habitat=worldFor(r.chart)
    if(this.habitat!==habitat){
      this.habitat=habitat
      this.skies=illumination(habitat)
      u.climate.value.set(habitat.cloud,habitat.shear,(habitat.seed%3271)*.067,habitat.shape)
    }
    const a=this.skies![Math.max(0,r.section-1)],b=this.skies![r.section]
    const mix=smooth(0,Math.min(3.2,(b.end-b.start)*.52),r.time-b.start)
    u.night.value=lerp(a.shade,b.shade,mix)
    u.tint.value=lerp(a.tint,b.tint,mix)+u.intensity.value*(beat.contour*.075-beat.tension*.098+beat.anticipation*.12)
    u.weather.value.set(lerp(a.level,b.level,mix),lerp(a.bright,b.bright,mix),habitat.signature.sharpness,habitat.signature.balance)
    u.tideProgress.value=r.time/r.chart.duration
    u.wind.value=frame.reduced?0:smooth(18.5,40,r.worldSpeed)
    for (const key of ['surf','deep','glint','zenith','midSky','keyLight','horizonColor'] as const)
      u[key].value.lerpColors(a[key],b[key],mix)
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
    u.frustum.value.set(frame.tangent*w/frame.height,frame.yaw,ys)
  }

  /** Render the actual islands and sky from a second viewpoint mirrored below
   * the mean sea level. The surface shader then distorts the image with swell. */
  reflect(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,scene:T.Scene) {
    this.shadows.update(renderer,scene,this.uniforms.travel.value,this.uniforms.time.value,this.uniforms.sunDirection.value,this.quality)
    const target=this.mirror
    const w=renderer.domElement.width,h=renderer.domElement.height
    const scale=Math.min(.43,790/Math.max(w,h))*this.quality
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
    const k=Math.min(.71,1190/Math.max(w,h))*this.quality
    const sw=Math.max(16,Math.round(w*k)),sh=Math.max(16,Math.round(h*k))
    if(sw!==subsurface.width||sh!==subsurface.height)subsurface.setSize(sw,sh)
    this.uniforms.screen.value.set(w,h)
    this.uniforms.displayScale.value=renderer.getPixelRatio()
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
