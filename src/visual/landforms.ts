import * as T from 'three'
import { randomStream, TAU, clamp } from '../math.ts'

type V = [number,number,number]

/** Mesh builder for the volcanic archipelago. Geometry is static in island
 * coordinates, including the little antennae, lanterns and mineral growths. */
class Island {
  pos:number[]=[]
  kind:number[]=[]
  rnd
  constructor(seed:number) {this.rnd=randomStream(seed)}
  tri(a:V,b:V,c:V,id=0) {
    this.pos.push(...a,...b,...c)
    this.kind.push(id,id,id)
  }
  quad(a:V,b:V,c:V,d:V,id=0) {
    this.tri(a,b,c,id);this.tri(a,c,d,id)
  }
  join(a:V[],b:V[],id=0) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      this.quad(a[i],a[j],b[j],b[i],id)
    }
  }
  circle(x:number,y:number,z:number,r:number,n=7,angle=0) {
    const ring:V[]=[]
    for(let k=0;k<n;k++){
      const a=angle+k*TAU/n
      ring.push([x+r*Math.cos(a),y,z+r*Math.sin(a)])
    }
    return ring
  }
  tube(x:number,y:number,z:number,r:number,h:number,id=4,taper=1) {
    const a=this.circle(x,y,z,r,7)
    const b=this.circle(x,y+h,z,r*taper,7)
    this.join(a,b,id)
    for(let i=0;i<b.length;i++)this.tri([x,y+h,z],b[i],b[(i+1)%b.length],id)
  }
  shelf(x:number,y:number,z:number,width:number,h:number,twist:number,shape=0,kind=0) {
    const rand=this.rnd
    const n=6+Math.floor(rand()*3)
    const yaw=rand()*TAU
    let start:V[]=[]
    const scale=Array.from({length:n},()=>.68+rand()*.65)
    const levels=shape===0?[[0,1.33],[.34,.9],[.67,.67],[.887,.34],[1,.123]]:
      shape===1?[[0,1.16],[.58,.81],[.76,.86],[.94,.76],[1,.65]]:
      [[0,1],[.28,1.07],[.645,.71],[.86,.42],[1,.049]]
    const edge=shape===1?.021:.074
    for(const [u,w] of levels){
      const ring:V[]=[]
      for(let i=0;i<n;i++) {
        const a=yaw+TAU*i/n
        const radius=w*width*scale[i]*(.89+.21*rand())
        ring.push([x+u*twist+Math.cos(a)*radius,
          y+h*(u+(rand()-.5)*edge),
          z+Math.sin(a)*radius*.75])
      }
      if(start.length)this.join(start,ring,kind)
      else if(h<0||kind===7)for(let i=0;i<n;i++)this.tri([x,y,z],ring[i],ring[(i+1)%n],kind)
      start=ring
    }
    for(let i=0;i<n;i++)this.tri([x+twist,y+h*1.025,z],start[i],start[(i+1)%n],kind)
  }
  tree(x:number,y:number,z:number,h:number) {
    const r=h*(.154+this.rnd()*.23)
    this.tube(x,y,z,.035*h,h,4,.46)
    this.tube(x,y+h*.63,z,r*.26,h*.307,5,3.98)
    this.tube(x,y+h*.935,z,r*1.03,h*.029,2,.97)
    this.tube(x,y+h*.992,z,r,h*.11,5,.31)
  }
  tower(x:number,y:number,z:number,h:number) {
    const rad=h*.063
    this.tube(x,y,z,rad*1.4,h*.795,4,.42)
    this.tube(x,y+h*.662,z,rad,h*.087,4,2.24)
    this.tube(x,y+h*.745,z,rad*2.15,h*.024,2,1.15)
    this.tube(x,y+h*.769,z,rad*.96,h*.121,4,.87)
    this.tube(x,y+h*.874,z,rad*1.41,h*.047,1,.75)
    this.tube(x,y+h*.92,z,rad*1.26,h*.075,4,.27)
    this.tube(x,y+h*.985,z,rad*.16,h*.212,4,.48)
    this.tube(x,y+h*1.181,z,rad*.32,h*.041,3,.84)
  }
  harbor(x:number,y:number,z:number,scale:number,n:number) {
    for(let i=0;i<n;i++){
      const size=scale*(.52+this.rnd())
      const px=x+(i-.5*n)*.53*scale
      const pz=z+1.1*(this.rnd()-.5)*scale
      this.tube(px,y-1.11*scale,pz,.273*scale,1.09*scale+size*.72,4,.93)
      this.tube(px,y+size*.68,pz,.278*scale,.06*size,this.rnd()<.42?2:1,1)
      this.tube(px,y+size*.74,pz,.28*scale,.13*size,4,.64)
    }
  }
  minerals(x:number,y:number,z:number,scale:number) {
    for(let i=0;i<5;i++) {
      const diamond=scale*(.61+this.rnd()*.7)
      this.shelf(x+(.39*i-.77)*scale,y,z+this.rnd()*.38*scale,.14*diamond,.84*diamond,
        (i-1.61)*.134*diamond,2,i%2?6:0)
    }
  }
  arch(origin:number,length:number,height:number,z:number) {
    const count=21
    let last:V[]=[]
    for(let i=0;i<=count;i++){
      const a=Math.PI*i/count
      const x=origin+length*Math.cos(a)
      const y=height*Math.sin(a)-.45
      const power=height*(.278+.097*Math.cos(a*2.1)+.042*Math.sin(a*9.31))*(.96+.13*this.rnd())
      const ring:V[]=[]
      for(let k=0;k<8;k++){
        const angle=TAU*k/8
        const radius=power*(.81+.37*this.rnd())
        ring.push([x+Math.cos(a)*Math.cos(angle)*radius,
          y+Math.sin(a)*Math.cos(angle)*radius,
          z+Math.sin(angle)*radius*1.23])
      }
      if(last.length)this.join(last,ring)
      last=ring
      if(i%2===0&&i!==0){
        this.shelf(x,y,z+.12,.63*power,power*(1.15+1.21*this.rnd()),.13,0)
        this.shelf(x,y,z,.57*power,-power*(1.0+.51*this.rnd()),-.17,2)
      }
    }
  }
  finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('materialId',new T.Float32BufferAttribute(this.kind,1))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
}

/** Seamless two-dimensional ridged terrain. Twist the ridgeline at a much
 * longer wavelength than the erosion gullies and vary the angle of repose.
 * Sampling in world units keeps adjacent tiles and the wrap seam watertight. */
function lattice(seed:number,x:number,z:number){
  let a=Math.imul(x,0x1f1f1f1f)^Math.imul(z,0x2bad1529)^seed
  a=Math.imul(a^(a>>>15),0x2c1b3c6d)
  a=Math.imul(a^(a>>>12),0x297a2d39)
  return ((a^(a>>>15))>>>0)/2147483648-1
}
function ridgeNoise(x:number,z:number,cycles:number,seed:number){
  const u=x*cycles,v=z*cycles
  const i=Math.floor(u),j=Math.floor(v)
  const a=i-cycles*Math.floor(i/cycles),b=(a+1)%cycles
  const t=u-i,s=v-j
  const tx=t*t*(3-2*t),tz=s*s*(3-2*s)
  return (1-tz)*((1-tx)*lattice(seed,a,j)+tx*lattice(seed,b,j))+
    tz*((1-tx)*lattice(seed,a,j+1)+tx*lattice(seed,b,j+1))
}

export function mountainTile(tile:number,width:number,count:number,far:boolean){
  const seed=far?13729:22509
  const mesh=new Island(seed+tile*31)
  const nx=far?120:138,nz=far?16:21
  let prev:V[]=[]
  for(let k=0;k<=nz;k++){
    const u=k/nz
    const path:V[]=[]
    for(let i=0;i<=nx;i++){
      const x=(i/nx+tile)/count
      const z=(u-.5)*.57/count
      const bend=ridgeNoise(x,z,15,seed+7)
      const twist=ridgeNoise(x,z,44,seed+27)
      const v=x+.0047*twist+.011*bend+.0031*u
      const w=z+.0037*twist+.0031*bend
      const mass=ridgeNoise(v,w,12,seed+103)*.48+ridgeNoise(v,w,23,seed+13)*.29
      const shoulder=Math.max(.0,1-Math.abs(2*u-1+.35*bend+.14*twist))
      const cliff=1-Math.abs(ridgeNoise(v,w,46,seed+17))
      const ravine=1-Math.abs(ridgeNoise(v,w,107,seed+21))
      const talus=ridgeNoise(x,z,253,seed+39)
      const silt=ridgeNoise(x,z,692,seed+51)
      const height=(far?41:30)*clamp(.281+mass+.26*cliff**2+.154*ravine+.071*talus+.028*silt,0,1.3)
      const base=height*shoulder**(1.34+.42*twist)+1.29*talus+.44*silt
      const h=base*Math.min(1,u*7,(1-u)*7)-1.81
      const px=(i/nx-.5)*width+.146*h+.065*width*bend
      path.push([px,h,(u-.5)*width*.57+3.04*twist])
      if(k>0&&i>0)mesh.quad(path[i-1],prev[i-1],prev[i],path[i],8)
    }
    prev=path
  }
  return mesh.finish()
}

export function port(seed:number,mode:number) {
  const m=new Island(seed),rng=m.rnd
  if(mode===1) {
    m.arch(-1.5,6.3,7.88,0)
    for(const side of [-1,1]){
      const x=-1.5+side*6.66
      for(let j=0;j<13;j++)m.shelf(x+(rng()-.5)*5.3,-1.1,3.2*rng(),1.44,.95+2.3*rng(),rng()-.5,1)
      m.minerals(x,.3,2.61,1.61)
    }
    m.tower(-2.51,9.12,-.45,2.1)
    m.harbor(-7.3,.57,3.21,.65,9)
  } else if(mode===2) {
    for(let j=0;j<21;j++) {
      m.shelf((rng()-.5)*12,-1,rng()*3,1.63,1.55+1.17*rng(),rng()*.52,1)
    }
    m.shelf(1.38,-1.1,.69,3.48,4.27,1.16,1)
    m.tower(2.68,3.13,.53,5.4)
    for(let j=0;j<13;j++)m.tree(-5.65+3.1*rng(),1.15,rng()*2.13,1.67+2.23*rng())
    m.harbor(.07,1.21,3.46,.85,15)
    m.minerals(4.57,.79,3.06,1.5)
  } else {
    const side=mode===0?1:-1
    const high=mode===0?10.56:7.15
    for(let i=0;i<36;i++){
      const x=17*(rng()-.5)
      const profile=clamp(1-Math.abs(x-1.65*side)/8)
      const h=1.64+high*profile*profile*(.4+.41*rng())
      m.shelf(x,-.78,(rng()-.66)*5.98,.93+1.84*rng(),h,.23+1.09*side*rng(),i%4?0:1)
    }
    for(let i=0;i<7;i++){
      const x=(rng()-.34)*6
      m.shelf(x*side,-.67,rng()*.97-.57,.679+rng()*.92,(.62+.51*rng())*high,1.87*side*rng())
    }
    for(let j=0;j<14;j++){
      const x=-6.66+12*rng()
      m.shelf(x,-.85,rng()+2.63,1.18,1.14+2.32*rng(),rng()-.33,1)
    }
    m.harbor(-1.83,.43,4.44,.75,12)
    m.tower(-4.84,1.32,2.62,2.78)
    m.minerals(1.45,.84,3.46,1.62)
    for(let j=0;j<7;j++)m.tree(-4.1-3*rng(),.352,rng()+2.31,1.39+1.67*rng())
  }
  return m.finish()
}

export function aerie(seed:number,mode:number) {
  const m=new Island(seed),rng=m.rnd
  m.shelf(0,.0,0,2.12,-3.65,-.67,2)
  for(let j=0;j<27;j++) {
    const a=j*2.4123,d=.46+1.8*rng()
    const x=Math.cos(a)*d,z=.772*Math.sin(a)*d
    const h=.63+(3.8-d)*rng()
    m.shelf(x,-.18,z,.54+.39*rng(),-h,-.34*rng(),2)
    m.shelf(x,-.46,z,.55+.34*rng(),.48+.38*rng(),.15*rng(),1)
    if(j%6===0)m.shelf(x,.11,z,.34,-h*.85,0,2,6)
  }
  if(mode===0) {
    m.tower(.15,.19,0,3.28)
    m.harbor(.24,.09,.91,.72,8)
    for(let k=0;k<11;k++)m.tree(1.5-3.13*rng(),.08,rng()-.28,1.39*rng()+.48)
  } else if(mode===1) {
    m.shelf(-.28,-.38,0,1.11,2.31,.53,0)
    m.minerals(-1.11,.22,.71,1.24)
    m.minerals(.96,.241,.91,1.88)
    m.harbor(.11,.012,1.69,.55,6)
  } else {
    for(let j=0;j<12;j++)m.tree(-1.97+3.94*rng(),.112,rng()-.06,.72+2.18*rng())
    m.tower(1.52,.24,1.02,1.67)
  }
  for(let j=0;j<12;j++){
    m.shelf(-2.8+5.23*rng(),-2.27-2.31*rng(),.713,.098+.126*rng(),-.13-.36*rng(),-.11,2,7)
  }
  return m.finish()
}
