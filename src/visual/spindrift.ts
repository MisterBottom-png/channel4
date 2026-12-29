import * as T from 'three'
import { sample, type Rhythm } from '../analysis.ts'
import { clamp, randomStream } from '../math.ts'
import type { Ride } from '../physics.ts'
import type { View } from './ocean.ts'
import fragment from '../shaders/breaker.frag?raw'

const count=1792
/** Wind shears spray from rising caps. Sample the water at the birth of
 * every droplet, so pausing, a low frame rate or jumping to a new song
 * position never moves an airborne plume with its parent wave. */
export class Spindrift {
  private geo=new T.BufferGeometry()
  private vertices=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  private detail=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  private dice=Float32Array.from({length:16392},randomStream(338150))
  private pixels={value:1}
  readonly points:T.Points
  constructor(){
    this.geo.setAttribute('position',this.vertices)
    this.geo.setAttribute('detail',this.detail)
    this.points=new T.Points(this.geo,new T.ShaderMaterial({
      uniforms:{pixels:this.pixels},
      vertexShader:`
        uniform float pixels;
        attribute vec3 detail;
        varying vec3 vColor;
        varying float vOpacity;
        varying float vMist;
        void main(){
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=clamp(detail.x*pixels,1.,35.);
          vColor=mix(vec3(.64,.91,1.),vec3(1.,.809,.898),detail.z);
          vOpacity=detail.y;
          vMist=step(.16,detail.x);
        }`,
      fragmentShader:fragment,transparent:true,depthWrite:false,
    }))
    this.points.frustumCulled=false
    this.points.renderOrder=-1
  }
  update(r:Ride,v:View,b:Rhythm){
    const c=r.course,d=this.dice
    const first=c.arcAt(r.x+(v.offset-.76*v.width-8)/r.waveScale).index
    const last=c.arcAt(r.x+(v.offset+.81*v.width+8)/r.waveScale).index
    this.pixels.value=1.28/v.worldPerPixel
    let used=0
    for(let i=first-first%2;i<=last&&used<count;i+=2){
      const size=clamp((c.arcs[i].y-2.7)/4.3)
      const n=v.reduced?53:197
      for(let j=0;j<n&&used<count;j++){
        const s=(Math.imul(i*151+j,3571) >>> 0) & 16383
        const age=(r.time+.79*d[s])%.79
        const t=r.time-age
        const crest=c.arc(i,t)
        const high=sample(r.chart.sparkle,t)
        const gust=.5+.5*Math.sin(1.38*t+i*17.9+.68*Math.sin(4.5*t+1.6*i))
        const strength=clamp(.05+.22*size+.32*gust+.29*high+.29*sample(r.chart.onset,t)+.17*crest.vy0)
        if(d[s+1]>strength)continue
        const drift=d[s+2]*2-1
        const x=crest.x+drift*(1.4+1.85*strength)
        const face=c.arc(drift<0&&i?i-1:i,t)
        const h=c.forecast(face.index,clamp((x-face.x)/face.dx),t)
        const mist=j%5===0
        const vx=crest.vx0*.53+1.78+d[s+3]*4.7
        const vy=1.1+strength*2.88+1.33*d[s+4]+crest.vy0*.84
        const px=(x-r.x)*r.waveScale+vx*age
        const py=h.y+age*(vy-9.54*age)
        const alpha=clamp((.69-age)*2.65)*strength*(mist?.22:.78)*clamp(.31+.48*Math.abs(px))
        this.vertices.setXYZ(used,px,py*v.vertical,.13-d[s+6]*.91)
        this.detail.setXYZ(used,(mist?.27:.04)*(1+1.21*d[s+5]),alpha*(1+.25*v.pulse+(v.reduced?0:.15*b.strong)),d[s+7])
        used++
      }
    }
    this.geo.setDrawRange(0,used)
    this.vertices.needsUpdate=this.detail.needsUpdate=true
  }
}
