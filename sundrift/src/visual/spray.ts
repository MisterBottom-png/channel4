import * as T from 'three'
import { clamp, randomStream } from '../math.ts'
import { local } from '../music/changes.ts'
import type { Ride } from '../physics.ts'

const MAX=1590
const gravity=37
const _q=new T.Vector3()

/** Whitewater is ejected from the two rails of the board. The position of
 * every droplet is ballistic in the world frame. Already released water
 * keeps falling naturally after takeoff. */
export class Spray {
  group=new T.Group()
  private vertices=new T.BufferAttribute(new Float32Array(MAX*3),3).setUsage(T.DynamicDrawUsage)
  private detail=new T.BufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage)
  private geo=new T.BufferGeometry()
  private pixels={value:32}
  private used=0
  private seed=Float32Array.from({length:32768},randomStream(209512))
  constructor() {
    this.geo.setAttribute('position',this.vertices)
    this.geo.setAttribute('detail',this.detail)
    const points=new T.Points(this.geo,new T.ShaderMaterial({
      uniforms:{pixels:this.pixels},
      vertexShader:`
        uniform float pixels;
        attribute vec4 detail;
        varying vec4 v;
        void main(){
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=clamp(detail.x*pixels,1.1,36.);
          v=detail;
        }`,
      fragmentShader:`
        varying vec4 v;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float sn=sin(v.z),cs=cos(v.z);
          vec2 p=mat2(cs,sn,-sn,cs)*uv;
          p.y*=1.11+.87*v.w;
          float d=length(p);
          float froth=1.-smoothstep(.26,1.,d);
          vec3 tone=mix(vec3(.18,.689,1.),vec3(.895,.991,1.),v.w);
          tone+=.43*exp(-length(p+vec2(.17,.13))*2.35);
          gl_FragColor=vec4(tone,froth*v.y);
        }`,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    }))
    points.frustumCulled=false
    points.renderOrder=2
    this.group.add(points)
  }
  private put(x:number,y:number,z:number,size:number,alpha:number,angle:number,hue:number) {
    if(this.used>=MAX||alpha<.012)return
    this.vertices.setXYZ(this.used,x,y,z)
    this.detail.setXYZW(this.used,size,alpha,angle,hue)
    this.used++
  }
  private flush(pix:number){
    this.pixels.value=pix
    this.geo.setDrawRange(0,this.used)
    this.vertices.needsUpdate=this.detail.needsUpdate=true
  }
  ride(r:Ride,pix:number,vertical:number,size:number,reduced:boolean) {
    this.used=0
    const path=r.history
    const cue=reduced?undefined:r.chart.listening?.story?.performance
    const seed=this.seed
    for(let i=0;i<Math.min(89,path.count);i++){
      const m=path.recent(i)
      if(!m.grounded)continue
      const t=r.time-m.time
      const ang=Math.atan(Math.tan(m.angle)*vertical/r.waveScale)
      const c=Math.cos(ang),s=Math.sin(ang)
      const impact=Math.exp(-21*(m.time-m.lastLand))
      const speed=clamp(Math.hypot(m.vx*r.waveScale,m.vy)/18,.56,1.67)
      const arrival=reduced?0:Math.exp(-18*Math.abs(m.time-r.lastLiftLand))
      // Measure the rail pressure at ejection. An old spray arc should not
      // bend or grow in midair when a new drum enters.
      const strike=cue?local(cue.accents,m.time):0
      const push=(.79+.31*strike+.33*speed+.12*r.momentum+.57*arrival+(m.diving?.15:0))*(reduced?.68:1)
      const num=Math.floor((13+5*speed+31*impact+24*arrival+7*strike)*(reduced?.55:1))
      const sample=Math.round(m.time*120)
      // Dense short-lived foam where each rail parts the water. As the fan
      // expands its particles separate into the longer ballistic spray below.
      if(t<.216){
        const foam=reduced?4:11
        for(let j=0;j<foam;j++){
          const idx=(Math.imul(sample*19+j,337)&16383)+7209
          const a=seed[idx],b=seed[idx+1],d=seed[idx+2],e=seed[idx+3]
          const strength=(1.34+.67*a)*push
          const life=(.108+.087*b)*clamp(push,.71,1.08)
          if(t>life)continue
          const spread=(1.08+.39*d)*size
          const vx=m.vx*.57-4.9-a*2.88
          const vy=vx*Math.tan(ang)+strength*(1.18+2.42*b)
          const px=(m.x-r.x)*r.waveScale-c*spread+vx*t
          const py=m.y*vertical-s*spread+.056*size+vy*t-19*t*t
          this.put(px,py,.065+(j%2?1:-1)*(.165+(2.6+3.1*e)*t),
            (.107+.258*e*e)*size,clamp(1.05-t/life)*.72,Math.atan2(vy-gravity*t,vx-m.vx),.12+.67*a)
        }
      }
      for(let j=0;j<num;j++){
        const index=Math.imul(sample*51+j,253)&32767
        const a=seed[index],b=seed[(index+1)&32767],d=seed[(index+2)&32767],e=seed[(index+3)&32767]
        const f=seed[(index+4)&32767],g=seed[(index+5)&32767]
        const life=(.121+.289*b+.13*d)*push+.12*impact
        if(t>life)continue
        const rail=(.55+.93*d-(j>13?1.32*impact*f:0))*size
        const vx=m.vx*.43-3.68-a*6.7
        const vy=clamp(vx*Math.tan(ang),-4.1,6.1)+(2.48+6.66*b*b+.69*g+5.88*impact)*push
        const dx=(m.x-r.x)*r.waveScale
        const x=dx-rail*c+vx*t
        const y=m.y*vertical-rail*s+.069*size+vy*t-.5*gravity*t*t
        const z=.114+(j%2?1:-1)*(.146+(1.4+3.46*f)*t)
        const alpha=clamp(1-t/life)*(.72+.28*b)
        this.put(x,y,z,(.064+.241*e**3)*(1-.44*t/life)*size,
          alpha,Math.atan2(vy-gravity*t,vx-m.vx),.32+.68*g)
      }
    }
    this.flush(pix)
  }
  /** The rider selection pose skims the same water, without an engine jet. */
  showcase(root:T.Group,t:number,pix:number,pulse:number) {
    this.used=0
    const rng=this.seed
    root.updateWorldMatrix(true,false)
    for(let i=0;i<830;i++){
      const j=i*8
      const a=(rng[j]+t*(1.71+1.33*rng[j+1]))%1
      const energy=rng[j+2]
      const x=-.88-.77*rng[j+3]-(.46+1.31*rng[j+4])*a
      const y=-.188+(.32+1.63*energy**2)*a*(1+.29*pulse)-1.12*a*a+.044*rng[j+6]
      const z=(rng[j+5]-.5)*(.37+a*1.07)
      if(y<-.222)continue
      _q.set(x,y,z).applyMatrix4(root.matrixWorld)
      this.put(_q.x,_q.y,_q.z,.011+.048*rng[j+7]**3,(1-a)*.97,
        -.57+1.17*a,.44+.56*rng[j+6])
    }
    this.flush(pix)
  }
}
