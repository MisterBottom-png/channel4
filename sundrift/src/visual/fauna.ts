import * as T from 'three'
import { clamp, randomStream, smooth, TAU } from '../math.ts'
import type { Ride } from '../physics.ts'
import type { Ocean, View } from './ocean.ts'

type V = [x:number, y:number, z:number]
type P = [position:V, glow:number, highlight:number]
/** Both species have an actual body, paired fins and a flexible tail. A travelling
 * wave bends the fin vertices independently, keeping the head still. */
function swimmer(ray:boolean) {
  const pos:number[]=[],livery:number[]=[]
  function tri(a:P,b:P,c:P) {
    for(const [p,g,h] of [a,b,c]) {
      pos.push(...p)
      livery.push(g,h)
    }
  }
  function quad(a:P,b:P,c:P,d:P) {tri(a,b,c);tri(a,c,d)}
  const body:V[]=ray?
    [[-.78,.012,.016],[-.56,.075,.09],[-.16,.135,.23],[.21,.154,.315],[.56,.093,.232],[.65,.03,.127],[.67,.022,.035]]:
    [[-.43,.02,.02],[-.17,.102,.069],[.12,.123,.082],[.28,.092,.064],[.42,.022,.022],[.43,.001,.005]]
  const steps=ray?14:7
  function spot(i:number,j:number):P {
    const [x,h,d]=body[i]
    const t=j*TAU/steps
    const u=Math.cos(t)
    return [[x,u*h,Math.sin(t)*d],.15+.45*Math.max(0,-u),Math.abs(u)<.23?.51:0]
  }
  for(let i=1;i<body.length;i++)for(let j=0;j<steps;j++) {
    quad(spot(i-1,j),spot(i,j),spot(i,j+1),spot(i-1,j+1))
  }
  for(const s of [-1,1]) {
    const eyeX=ray?.45:.249,eyeY=ray?.025:.03,eyeZ=(ray?.278:.083)*s,r=ray?.041:.03
    quad([[eyeX-r,eyeY,eyeZ],.8,1.3],[[eyeX,eyeY+r,eyeZ],1,1.6],
      [[eyeX+r*1.6,eyeY,eyeZ],.6,1.9],[[eyeX,eyeY-r,eyeZ],.9,1.6])
    if(ray) {
      // Swept pectoral fins with a bright leading edge and speckled tips.
      const fin=(i:number,j:number):P=>{
        const u=i/16,v=j/9
        const z=s*(.127+u*1.39)
        const x=.53-.73*u-.33*u*u-v*(1.105-.73*u-.34*u*u)
        const y=.061*Math.sin(Math.PI*v)+.19*u*u-.039*v
        const marks=j===0?.97:j===9?.56:j===2&&i%3===0?.82:0
        return [[x,y,z],.05+.28*u+.17*Math.sin(v*Math.PI)+.36*(i===16?1:0),marks]
      }
      for(let j=0;j<9;j++)for(let i=0;i<16;i++)
        quad(fin(i,j),fin(i+1,j),fin(i+1,j+1),fin(i,j+1))
      // Rolled cephalic fins and dorsal ridge.
      const whisker=(i:number,j:number):P=>{
        const u=i/6
        return [[.43+.49*u,.023-.115*Math.sin(Math.PI*u)+j*.06*(1-u),s*(.164+.097*u+j*.065*(1-u))],.15+.5*u,j?0:.86]
      }
      for(let i=0;i<6;i++)quad(whisker(i,0),whisker(i+1,0),whisker(i+1,1),whisker(i,1))
      const thread=(i:number,j:number):P=> {
        const u=i/18
        return [[-.45-1.89*u,.01+.118*u*u+j*(.035-.025*u),s*(.035+.085*u)],.39,.33+.5*u]
      }
      for(let i=0;i<18;i++)quad(thread(i,0),thread(i+1,0),thread(i+1,1),thread(i,1))
    } else {
      tri([[-.32,0,0],.28,0],[[-.61,.169*s,0],.87,.6],[[-.5,0,0],.55,0])
      tri([[.042,-.067,.06*s],.6,0],[[-.12,-.142,.173*s],.8,.2],[[-.092,-.041,.051*s],.17,0])
      tri([[.13,.073,0],.4,.4],[[-.16,.181,0],.67,.5],[[-.13,.07,.02*s],.26,0])
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('livery',new T.Float32BufferAttribute(livery,2))
  geo.computeVertexNormals()
  return geo
}

function school(ocean:Ocean,rays:boolean,max:number) {
  const mat=new T.ShaderMaterial({
    defines:rays?{RAYS:1}:{},
    uniforms:ocean.uniforms,
    vertexShader:`
      attribute vec2 livery;
      attribute vec3 style;
      uniform float time;
      varying vec3 vStyle;
      varying vec3 vLight;
      void main() {
        vec3 p=position;
        float phase=style.x;
        #ifdef RAYS
          float flap=time*(3.25+.51*sin(phase))+phase;
          float span=max(.0,abs(p.z)-.19);
          p.y+=.52*pow(span,1.55)*sin(flap-1.47*span+.61*p.x);
          p.z*=1.-.13*span*pow(abs(sin(flap-1.47*span)),2.);
          float tail=max(.0,-p.x-.52);
          p.y+=.15*tail*sin(3.21*p.x+time*3.71+phase);
          p.z+=.09*tail*sin(3.71*p.x+time*3.42+phase);
        #else
          float swim=sin(5.*p.x+time*10.+phase);
          p.z+=.29*swim*max(.0,.11-p.x);
          p.y+=.083*swim*max(.0,-p.x);
        #endif
        vStyle=style;
        vLight=vec3(livery,abs(dot(normal,normalize(vec3(.29,.83,-.47)))));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec3 vStyle;
      varying vec3 vLight;
      uniform vec3 surf;
      uniform vec3 glint;
      uniform float time;
      uniform float night;
      uniform float beat;
      uniform vec4 coastalTone;
      uniform float coastalMotion;
      uniform vec4 coastalFront;
      void main(){
        float flicker=.78+.18*coastalFront.y+.27*coastalTone.z*coastalMotion+.09*sin(time*6.+vStyle.x)*coastalMotion;
        vec3 tone=mix(surf,glint,vStyle.y);
        float edge=vLight.y;
        #ifdef RAYS
          vec3 warm=mix(vec3(1.,.51,.19),vec3(.98,.94,.61),vStyle.y);
          vec3 base=mix(vec3(.083,.047,.22),vec3(.24,.17,.43),vLight.z);
          vec3 c=base+tone*(vLight.x*.74+.48*edge*flicker)+warm*pow(edge,2.)*flicker;
          c+=smoothstep(.77,1.,vStyle.z)*(.12+edge+.25*vLight.x)*mix(tone,vec3(.23,.94,1.),.63);
          c=mix(mix(vec3(.552,.22,.37),vec3(.21,.17,.47),night),c,vStyle.z);
          gl_FragColor=vec4(c,1.);
        #else
          vec3 c=mix(tone,vec3(.23,.89,1.),.29)+.34*vLight.y;
          float lum=(.35+.47*vLight.z+.8*edge+.41*vLight.x)*flicker*vStyle.z;
          gl_FragColor=vec4(c,lum);
        #endif
      }`,
    transparent:!rays,
    depthWrite:rays,
    blending:rays?T.NormalBlending:T.AdditiveBlending,
    side:T.DoubleSide,
    forceSinglePass:true,
  })
  const geometry=swimmer(rays)
  geometry.setAttribute('style',new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage))
  const mesh=new T.InstancedMesh(geometry,mat,max)
  mesh.count=0
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}

const temp=new T.Object3D()
const wrap=(x:number,w:number)=>x-w*Math.floor(x/w+.5)
export class Fauna {
  group=new T.Group()
  private fish
  private rays
  private seeds:number[]=[]
  seed(value:number){this.seeds=Array.from({length:64},randomStream(value^625695))}
  constructor(ocean:Ocean) {
    this.fish=school(ocean,false,90)
    this.rays=school(ocean,true,16)
    this.group.add(this.fish,this.rays)
    this.rays.layers.enable(1)
    this.fish.layers.set(2)
  }
  update(r:Ride,v:View,eye:T.Vector3) {
    const {width:w,offset,cameraY,height:h,vertical:ys,time:t}=v
    const seed=this.seeds
    const fish=this.fish
    const style=fish.geometry.getAttribute('style')
    const factor=v.reduced?.6:1
    let used=0
    // Lanternfish swimming between the face of the glass wave and the viewer.
    // Back-project their screen-space habitat to account for the curved glass.
    const spacing=15
    const left=v.left-offset,right=v.right-offset
    const visibleBottom=cameraY-.5*h
    for(let i=0;i<12;i++){
      const direction=i%3?1:-1
      const center=wrap(i*spacing+(.66*seed[i]-.33)*spacing+direction*t*(1.56+.9*seed[2*i])*factor
        -r.worldX*(.72+.1*seed[i+4])+3,12*spacing)
      if(center<left-8||center>right+8)continue
      const level=-.54+(.13+.63*seed[(i+3)*3])*Math.min(-3.1,visibleBottom)
      const n=7+Math.floor(seed[4+i]*7)
      for(let j=0;j<n && used<90;j++) {
        const a=seed[(j*7+5*i)%64],b=seed[(j*13+2*i+6)%64],c=seed[(j*21+i*3+9)%64]
        const phase=t*1.89+i*3.11-a*.8-j*.41
        const x=center+direction*(2.44-.48*j+1.23*(b-.5)+.57*Math.cos(phase))
        if(x<left-1||x>right+1)continue
        const contact=r.course.at(r.x+(x+offset)/r.waveScale)
        const y=Math.min(contact.y*ys-1.52,level+.89*Math.sin(phase*.42)+.47*Math.sin(phase)+1.55*(c-.5)+.31*contact.y)
        if(y<visibleBottom-.34)continue
        const z=2.25+.9*b,scale=1-z/eye.z
        temp.position.set(eye.x+(offset+x-eye.x)*scale,eye.y+(y-eye.y)*scale,z)
        temp.rotation.set(-.37+.58*b,direction>0?.51:Math.PI-.46,.21*Math.cos(phase)+.1*contact.slope,'YXZ')
        temp.scale.setScalar((.32+.41*a)*scale)
        temp.updateMatrix()
        fish.setMatrixAt(used,temp.matrix)
        style.setXYZ(used,c*7,.08+.74*seed[i+11],(.118+.37*b)*smooth(.41,2.4,contact.y*ys-y))
        used++
      }
    }
    fish.count=used
    style.needsUpdate=fish.instanceMatrix.needsUpdate=true

    const rays=this.rays
    const marks=rays.geometry.getAttribute('style')
    let count=0
    const ray=(x:number,elev:number,z:number,size:number,phase:number,roll:number,bank:number,pitch:number,clarity:number)=>{
      if(x<left-5||x>right+5||count>=16)return
      const f=1-z/eye.z
      temp.position.set(eye.x+(offset+x-eye.x)*f,elev,z)
      temp.rotation.set(roll,bank,pitch,'ZYX')
      temp.scale.setScalar(size*f)
      temp.updateMatrix()
      rays.setMatrixAt(count,temp.matrix)
      marks.setXYZ(count,phase,.6+.37*Math.sin(phase),clarity)
      count++
    }
    // A pod skims the wind above the far shelf, banking on a long slow arc.
    for(let i=0;i<3;i++) {
      const flow=wrap(-5+seed[7]*123+i*41-r.worldX*.46+t*(2.27+.33*i)*factor,123)
      const air=3.56+1.53*Math.sin(t*.43+i*7.54)+2.21*seed[3*i+6]
      const tilt=.16*Math.cos(t*.43+i*7.54)
      for(let j=0;j<2+Math.floor(seed[i+12]*4);j++) {
        const phase=i*19.26+j*2.52
        const dz=seed[i+j+5]
        const x=flow-j*1.27+.39*Math.sin(phase+t)
        const y=air+1.1*(dz-.54)+.37*Math.cos(t*1.42+phase)
        ray(x,8.48+y*1.94,-31-dz*11,.272+.29*dz,phase,-.36+.33*Math.sin(t*.51+phase),-.72+.38*dz,tilt,.72)
      }
    }
    // Musical lifts bring a much closer pair up through the distant surf.
    // Elevation and perspective increase independently as the creatures breach.
    const opener=2.3+seed[18]*16.9
    const cycle=t-(r.lastDrop>0?r.lastDrop:opener)
    const gap=18+12*seed[46]
    const age=cycle>6?(cycle-6)%gap-gap*.46:cycle
    if(!v.reduced&&age>-.12&&age<5.7) {
      for(let i=0;i<2;i++){
        const s=clamp((age-.52*i)/4.78)
        if(s===0||s===1)continue
        const arc=Math.sin(s*Math.PI)
        const z=-18.7+14.2*arc-i*2.4
        const x=(.31+.128*seed[9]-.48*s)*w+1.51*Math.sin(TAU*s)-2.17*i
        const y=-2.7+(13.1+4.31*seed[26]-2.87*i)*arc
        ray(x,y,z,1.64-.67*i,i*2.28+.58,-.59+.47*Math.sin(5.5*s),-.79+.38*Math.cos(TAU*s),.93*Math.cos(s*Math.PI),.97)
      }
    }
    rays.count=count
    marks.needsUpdate=rays.instanceMatrix.needsUpdate=true
  }
}
