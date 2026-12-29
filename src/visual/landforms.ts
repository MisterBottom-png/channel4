import type { World, Coast } from './world.ts'
import { skyline, type Headland, type Route } from './route.ts'
import * as T from 'three'
import { randomStream, TAU, clamp } from '../math.ts'

type V = [number,number,number]

/** Build in island coordinates. The optional bend vector stores a local
 * petal hinge or a cloth displacement. The base is common to all passes. */
class Island {
  pos:number[]=[]
  kind:number[]=[]
  private folds?:Int8Array
  private rig(start:number,fn:(x:number,y:number,z:number)=>V){
    if(!this.folds||this.folds.length<this.pos.length){
      const array=new Int8Array(Math.max(this.pos.length*2,512))
      if(this.folds)array.set(this.folds)
      this.folds=array
    }
    for(let i=start;i<this.pos.length;i+=3){
      const offset=fn(this.pos[i],this.pos[i+1],this.pos[i+2])
      for(let j=0;j<3;j++)this.folds[i+j]=Math.round(127*clamp(offset[j]/6,-1,1))
    }
  }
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
  branch(a:V,b:V,r:number,tail:number,id=4) {
    const line=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const n=line.clone().cross(Math.abs(line.z)<.91?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize()
    const side=n.clone().cross(line)
    const ring=(p:V,size:number)=>Array.from({length:6},(_,k)=>{
      const step=k*TAU/6
      return new T.Vector3(...p).addScaledVector(n,Math.sin(step)*size).addScaledVector(side,Math.cos(step)*size).toArray() as V
    })
    this.join(ring(a,r),ring(b,tail),id)
  }
  bloom(x:number,y:number,z:number,h:number,n:number){
    const xt=x+(.5-this.rnd())*h*.62,yt=y+h
    this.branch([x,y,z],[xt,yt,z],.081*h,.026*h,4)
    const petals=this.pos.length
    for(let i=0;i<n;i++){
      const a=i*TAU/n+xt,r=h*(.28+this.rnd()*.23)
      const petal=(along:number,side:number,elev:number):V=>[
        xt+r*(along*Math.cos(a)-side*Math.sin(a)),yt+r*elev,z+r*(along*Math.sin(a)+side*Math.cos(a))]
      const tip=petal(1.13,0,.24+this.rnd()*.46)
      for(const s of [-1,1]){
        const center=petal(.66,0,.034),edge=petal(.64,s*.33,.316)
        this.tri(petal(0,0,-.17),center,edge,i%3?9:5)
        this.tri(center,edge,tip,i%3?9:5)
        this.tri(petal(0,0,-.17),petal(.42,s*.2,-.25),petal(.84,.24*s,-.69),5)
      }
    }
    this.rig(petals,(px,py,pz)=>[px-xt,py-yt,pz-z])
    this.tube(xt,yt,z,.072*h,.114*h,1,.54)
    this.tube(xt,yt+.114*h,z,.038*h,.119*h,2,.084)
  }
  sail(x:number,y:number,z:number,h:number,direction:number){
    this.tube(x,y,z,.026*h,h,4,.34)
    for(const dir of [1,-1]){
      const w=(dir===1?.37:.22)*h*dir*direction
      const tip:V=[x,y+h*(dir===1?.93:.72),z]
      const root:V=[x,y+.16*h,z]
      const edge=(u:number):V=>[x+w*u,y+h*(.16+.066*u+.115*u*u),z+.11*h*Math.sin(Math.PI*u)]
      const top=(u:number):V=>[x+w*u,tip[1]+(edge(1)[1]-tip[1])*(1-Math.sqrt(1-u)),edge(u)[2]]
      const fabric=this.pos.length
      for(let j=0;j<7;j++){
        const a=j/7,b=(j+1)/7
        this.quad(edge(a),edge(b),top(b),top(a),j===0||j===5?9:13)
      }
      this.rig(fabric,px=>{
        const arc=Math.sin(Math.PI*(px-x)/w)
        return [0,0,.24*h*arc]
      })
      this.branch(root,edge(1),h*.016,h*.009,4)
      this.branch(tip,edge(1),h*.009,h*.007,1)
    }
    this.tube(x,y+h,z,h*.028,.045*h,2,.4)
  }
  gate(x:number,y:number,z:number,r:number,offset:number,full:boolean) {
    const count=54
    const point=(k:number,radius:number,depth:number):V=>{
      const a=offset+k*TAU/count
      return [x+radius*Math.cos(a),y+radius*Math.sin(a),z+depth+.21*radius*Math.cos(a)]
    }
    for(let j=0;j<count;j++){
      if(!full&&((j+2)%18>14||j%9===1))continue
      const a=point(j,r,0),b=point(j+1,r,0)
      const c=point(j,r*.88,0),d=point(j+1,r*.88,0)
      this.quad(a,b,d,c,j%9===0?2:4)
      this.quad(c,d,point(j+1,r*.88,-r*.145),point(j,r*.88,-r*.145),j%9===0?1:0)
      this.quad(point(j,r*1.03,0),point(j+1,r*1.03,0),a,b,2)
      if(!full)this.quad(point(j,r*.816,0),point(j+1,r*.816,0),point(j+1,r*.79,0),point(j,r*.79,0),10)
    }
  }
  city(x:number,y:number,z:number,h:number,w:number){
    const block=(scale:number,level:number):V[]=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>
      [x+i*w*scale,y+level*h,z+j*w*.84*scale])
    this.join(block(1,0),block(.96,.81),12)
    this.join(block(.96,.81),block(.94,.84),2)
    this.join(block(.94,.84),block(.67,.89),4)
    this.join(block(.67,.89),block(.57,.98),12)
    this.join(block(.57,.98),block(.015,1),10)
    if(this.rnd()<.42){
      this.tube(x,y+h,z,w*.094,h*.123,4,.52)
      this.tube(x,y+1.123*h,z,w*.118,w*.12,3,.75)
    }
  }
  volcano(h:number,r:number,flow:number){
    const n=28
    const slope=Array.from({length:n},()=>.89+this.rnd()*.24)
    let prev:V[]=[]
    for(const [alt,run] of [[-.065,1.14],[.14,.91],[.23,.71],[.42,.60],[.59,.48],[.64,.42],[.83,.32],[1,.253],[.91,.176],[.85,.035]]){
      const ring:V[]=[]
      for(let i=0;i<n;i++){
        const a=TAU*i/n+this.rnd()*.154
        const reach=run*r*slope[i]*(.97+.1*this.rnd())
        const pos:V=[reach*Math.cos(a)+.11*r*alt,h*(alt+.05*(this.rnd()-.5)),reach*Math.sin(a)]
        ring.push(pos)
      }
      if(prev.length){
        this.join(prev,ring,run<.24?11:0)
        if(run>=.24){
          for(let j=0;j<flow;j++){
            const i=(1+Math.floor(j*n/flow))%n
            const a=prev[i],b=ring[i]
            const at=(p:V,w:number):V=>[p[0]*1.029+w*.0064*r,p[1]+.045,p[2]*1.029]
            this.quad(at(a,-1),at(a,1),at(b,1),at(b,-1),11)
            this.quad(at(a,1),at(a,2.4),at(b,2),at(b,1),11)
          }
        }
      }
      prev=ring
    }
  }
  /** A closed shelf, a thin overhanging lip and a curved sheet of water.
   * Store a local cross-stream coordinate and fall time with the vertices
   * so the strands and falling foam stay attached through every deformation. */
  cataract(x:number,h:number,z:number,radius:number,voice:number){
    const w=radius*1.28
    const base=(y:number,r:number,front:number):V[]=>[
      [x-w*r,y,z+front],[x+w*r,y,z+front],[x+(w+1)*r,y,z-4.2],[x-(w+1)*r,y,z-4.2]]
    const lip=base(h,1,.0)
    const ledge=base(h-.61,1.08,-.13)
    const foot=base(-.81,1.28,-1.03)
    this.join(lip,ledge,0)
    this.join(ledge,foot,0)
    this.quad(lip[0],lip[1],lip[2],lip[3])
    const start=this.pos.length
    const strip=(a:number,b:number):V=>{
      const t=b/15,u=a/12*2-1
      const edge=radius*(.94+.23*t*t+.029*Math.sin(8*t+a))
      return [x+u*edge,h+.072-(h+.68)*t*t,z+.026+2.55*t+.09*t*Math.sin(2.35*a+t*7.3)]
    }
    for(let b=0;b<15;b++)for(let a=0;a<12;a++)
      this.quad(strip(a,b),strip(a+1,b),strip(a+1,b+1),strip(a,b+1),16)
    this.rig(start,(xx,yy)=>[(xx-x)*3.9/radius,Math.sqrt(Math.max(0,(h+.072-yy)/(h+.68)))*5,voice])
  }
  finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('materialId',new T.Float32BufferAttribute(this.kind,1))
    if(this.folds){
      const v=new Int8Array(this.pos.length)
      v.set(this.folds.subarray(0,v.length))
      geo.setAttribute('fold',new T.Int8BufferAttribute(v,3,true))
    }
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

export function mountainTile(tile:number,width:number,count:number,far:boolean,world:World,route?:Route){
  const {ridge}=world
  const seed=world.seed^(far?13729:22509)
  const mesh=new Island(seed+tile*31)
  const nx=route?(far?59:78):(far?99:102),nz=route?(far?8:12):(far?13:18)
  const scale=route?count/(far?19:20):1
  const whole=(n:number)=>Math.max(1,Math.round(n*scale))
  // Match musical position at the centre of the playing view. The extra
  // approach behind and ahead of the song stays outside the playable path.
  const layer=route?.ranges[far?2:1]
  const contour=Array.from({length:nx+1},(_,i)=>route&&layer?
    skyline(route,(tile+i/nx)*width-layer.left-8-.365*(far?348:194)):1)
  let prev:V[]=[]
  for(let k=0;k<=nz;k++){
    const u=k/nz
    const path:V[]=[]
    for(let i=0;i<=nx;i++){
      const x=(i/nx+tile)/count
      const z=(u-.5)*.57/count
      const bend=ridgeNoise(x,z,whole(15),seed+7)
      const twist=ridgeNoise(x,z,whole(44),seed+27)
      const v=x+(.0047*twist+.011*bend+.0031*u)/scale
      const w=z+(.0037*twist+.0031*bend)/scale
      const mass=ridgeNoise(v,w,whole(ridge.ridges-7),seed+103)*.48+ridgeNoise(v,w,whole(ridge.ridges+15),seed+13)*.29
      const shoulder=Math.max(.0,1-Math.abs(2*u-1+.35*bend+.14*twist))
      const cliff=1-Math.abs(ridgeNoise(v,w,whole(2*ridge.ridges),seed+17))
      const ravine=1-Math.abs(ridgeNoise(v,w,whole(107),seed+21))
      const talus=ridgeNoise(x,z,whole(253),seed+39)
      const silt=ridgeNoise(x,z,whole(692),seed+51)
      const height=contour[i]*(far?51:32)*ridge.scale*clamp(.29+mass+.3*cliff**2+ridge.rough*(.235*ravine+.133*talus+.039*silt),0,1.3)
      const base=height*shoulder**(1.34+.42*twist)+1.29*talus+.44*silt
      const h=(base-ridge.terrace*2.7*(base/2.7-Math.floor(base/2.7)))*Math.min(1,u*7,(1-u)*7)-2.5
      const px=(i/nx-.5)*width+ridge.tilt*h+.053*width*bend
      path.push([px,h,(u-.5)*width*.57+3.04*twist])
      if(k>0&&i>0)mesh.quad(path[i-1],prev[i-1],prev[i],path[i],8)
    }
    prev=path
  }
  return mesh.finish()
}

export function relic(seed:number,mode:Coast) {
  const m=new Island(seed),r=m.rnd
  if(mode==='city'||mode==='arches'){
    m.gate(0,0,0,3.8,r()*TAU,false)
    for(let i=0;i<5;i++){
      const a=i/5*TAU
      m.shelf(4.4*Math.cos(a),4.4*Math.sin(a)-.3,1,.29,.74,.1,2,6)
    }
  }else if(mode==='sails'){
    m.sail(0,-2,0,5.6,1)
    m.sail(-1,-1.7,-.76,3.7,1)
    m.shelf(0,-1.62,0,1.3,-1.44,.2,2,4)
    m.shelf(.74,-1.81,0,.49,1.21,.94,2,4)
    for(let i=0;i<3;i++)m.tube(-.86+.74*i,-2.36,0,.26,-.98,2,.03)
  }else if(mode==='garden'||mode==='reef'){
    const a=mode==='garden'
    m.bloom(0,-2.9,0,5.7,11)
    for(let i=0;i<14;i++){
      const t=TAU*i/14
      const x=Math.cos(t),z=Math.sin(t)
      m.shelf(x*.75,-1.49,z*.66,.46,1.1,x*.46,1,a?5:6)
      m.branch([x,-1.24,z],[x*.74,-r()*3.6-2,z],.05,.011,2)
    }
  }else{
    // A cliff cut at the sea plane has no underside. In the air build an
    // inverted, fractured keel and its crown as overlapping closed masses.
    const frost=mode==='glacier',mineral=frost?14:15
    const lean=r()>.5?1:-1
    m.shelf(0,.29,0,1.93,-3.15,-.54*lean,2,mineral)
    m.shelf(-.47*lean,-.28,0,.92,2.38+.58*r(),-.48*lean,2,0)
    m.shelf(.55*lean,-.48,.09,.86,1.87,.58*lean,2,mineral)
    for(let j=0;j<10;j++){
      const a=TAU*(j+r()*.37)/10
      const x=Math.cos(a),z=Math.sin(a)
      const length=.88+r()*1.36
      m.shelf(1.34*x,.25+r()*.28,1.12*z,.46+.43*r(),-length,-.19*lean+.31*x,2,j%4?0:mineral)
      if(j%2)m.shelf(1.42*x,-.23,1.09*z,.52+.11*r(),.65+.86*r(),.58*x,2,j%3?mineral:0)
    }
    for(let j=0;j<7;j++){
      const a=j*2.39,y=-1.52-r()*1.99,w=.1+r()*.21
      const x=(1.68+.72*r())*Math.cos(a)-.61*lean
      m.shelf(x,y,1.47*Math.sin(a),w,-1.7*w,.15*lean,2,j%3?0:mineral)
    }
  }
  return m.finish()
}

export function shoreIsland(seed:number,mode:Coast,feature:number,major:boolean){
  const m=new Island(seed),r=m.rnd
  const side=r()>.5?1:-1
  const h=major?1.08:.81
  const base=(n:number,power=1)=>{
    for(let i=0;i<n;i++){
      const x=(r()-.5)*16
      const height=(.77+1.81*r()+.54*(1-Math.abs(x)/8))*power
      m.shelf(x,-1,r()*4-2,.94+r()*1.46,1+height,.61*side*r(),1)
    }
  }
  if(mode==='caldera'){
    if(feature%3===0)m.volcano((6.4+r()*4.8)*h,8+r()*4,7)
    if(feature%3!==0){
      for(let j=0;j<11;j++)m.shelf(7*r()-3.5,-1.11,4*r()-2,.91+1.31*r(),h*(2.5+r()*7.43),side*(r()*4.1),2,j%5===3?15:0)
    }
    for(let i=0;i<28;i++){
      const x=(r()-.5)*18
      const height=1.5+Math.pow(Math.abs(x)/8,1.4)*h*(2+3.1*r())
      const z=4*r()+3.4
      m.shelf(x,-1,z,.66+.54*r(),height,side*(height*.19),i%4?1:0)
      if(i%4===0)m.shelf(x,-1,z+.41,.26,height*1.07,side*height*.19,2,15)
    }
  }else if(mode==='glacier'){
    for(let i=0;i<38;i++){
      const x=(r()-.5)*16
      const length=(1.68+9.44*clamp(1-Math.abs(x+2*side)/9)*(.42+.74*r()))*h
      const z=r()*6-3
      m.shelf(x,-.86,z,.46+r()*1.29,length,side*length*(.19+.23*r()),2,i%5?14:0)
      if(i%4===0)m.shelf(x,-.42,z+3.71,1.11,1.42+.47*r(),-.4*side,1,14)
    }
  }else if(mode==='sails'){
    base(19,.72)
    const n=major?3:2
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*4.41
      m.sail(x,.81,i-1,(i===1?10:4.7+3.25*r())*h,side)
    }
    m.harbor(0,1.67,3.21,.78,15)
    for(let i=0;i<6;i++)m.tree(6.7*side+(r()-.5)*2,.61,2*r()+1,1.23+r()*2.2)
  }else if(mode==='city'){
    base(13,.59)
    for(let i=0;i<26;i++){
      const x=(r()-.5)*16,z=(r()-.5)*5
      const size=(2.3+clamp(1-Math.abs(x+1.4*side)/11)*r()*9.6)*h
      m.city(x,-.81,z,size,.31+r()*.55)
    }
    if(major){
      m.city(-2.87*side,-.51,1.52,10.45,.64)
    }
    m.harbor(0,1.74,2.77,.84,18)
  }else if(mode==='garden'||mode==='reef'){
    base(24,.81)
    const large=mode==='garden'
    for(let i=0;i<11;i++){
      const x=(r()-.5)*14, z=r()*4-2
      const height=(i===0?8.41:.92+(1-Math.abs(x)/10)*(2.6+3.4*r()))*h
      if(large||i%4===0)m.bloom(x,1.05,z,height,7+Math.floor(r()*5))
      else for(let j=0;j<5;j++){
        m.branch([x,.72,z],[x+(j-2)*.34,height*(.76+r()*.32),z+r()],.26,.084,j%2?6:9)
      }
    }
    for(let i=0;i<17;i++)m.tree((r()-.5)*14,1.31,1.86+r()*1.3,1.4*r()+.47)
  }else{
    base(22,.6)
    const size=major?1.12:.72
    if(feature%3!==1)m.arch(0,5.1+2.83*r(),size*(5.2+3.1*r()),-.3)
    for(let i=0;i<13;i++){
      const sign=i%2?1:-1
      const height=(2.8+r()*5.17)*size
      m.shelf(sign*(3.92+r()*5.1),-.93,r()*4-2,.94+r()*1.34,height,sign*r()*1.4,i%3)
    }
    if(major&&feature%5===1)m.tower(-4.83,1.52,.32,6.7)
  }
  return m.finish()
}

/** A refrain's melodic outline is carved into its columns, including the
 * gaps between them. The waterfalls, shoals and their spray are generated
 * together. The hands of the clock never move the mouths along the coast. */
export function fallsIsland(seed:number,mode:Coast,form:Headland){
  const m=new Island(seed),rand=m.rnd
  const {height:h,peaks,breadth:w,mouths,side}=form
  const outlets:V[]=[]
  const crystal=mode==='glacier',ember=mode==='caldera'
  const formId=crystal?14:ember?15:0
  for(let i=0;i<peaks.length;i++){
    const u=i/(peaks.length-1)
    const note=peaks[i]
    const x=(u-.5)*29
    const z=-3.29-rand()*3.5
    const height=h*(.37+1.23*note)*(.77+.35*Math.sin(Math.PI*u))
    const lean=side*(.8+note)*(crystal?2.45:.73)
    m.shelf(x,-.97,z,2.19+rand()*1.34,height+1.4,lean,crystal||ember?2:1,crystal?14:0)
    for(let n=0;n<3;n++){
      const dx=x+(rand()-.5)*4.91
      const size=height*(.45+.73*rand())
      m.shelf(dx,-.86,z+rand()*3,1.11+rand()*.78,size+1.04,lean*.86,2,n===1?formId:0)
    }
    if(mode==='city'){
      for(let j=0;j<3;j++)m.city(x+lean+(rand()-.5)*2.77,.53*height,z,3.5+.81*height*rand(),.59+rand()*.28)
    }else if(mode==='garden'||mode==='reef'){
      m.bloom(x+lean,.95*height,z+.17,1.8+4.3*rand(),6+Math.floor(rand()*5))
    }else if(mode==='sails'&&i%3===1)m.sail(x+lean,.81*height,z,3.7+4.4*note,side)
  }
  if(mode==='arches')m.arch(-side*10.6,6.34+.63*w,7.8+4.55*rand(),-.92)
  const mouth=(x:number,height:number,z:number,r:number,voice:number)=>{
    m.cataract(x,height,z,r,voice)
    for(const dir of [-1,1]){
      const px=x+dir*1.53*r
      m.shelf(px,-1,z-.51,1.47+.61*rand(),height*(.91+.49*rand()),.68*dir,1)
      for(let j=0;j<4;j++)m.shelf(px+dir*rand()*1.6,-.84,z+rand()*1.95,.49+.47*rand(),
        height*(.24+.61*rand()),.72*dir,2,j===1?formId:0)
    }
    outlets.push([x,r,z+2.56])
  }
  mouth(1.6*side,h,2.6,w,1)
  if(mouths>1)mouth(9.1*side,h*(.45+.36*peaks[6]),1.25,w*.51,2)
  if(mouths>2)mouth(-5.8*side,h*(.53+.32*peaks[2]),.72,w*.48,3)
  for(let i=0;i<41;i++){
    const x=(rand()-.5)*37.5
    const z=rand()*6.6-1.6
    m.shelf(x,-1.2,z,.79+rand()*1.42,1.46+rand()**2*4.68,side*(rand()-.5)*1.8,i%2,i%7?0:formId)
  }
  const geo=m.finish()
  geo.userData.outlets=outlets
  return geo
}

/** Narrow stacks in the mist and occasional fractured rock in the shallows.
 * Even the nearest outcrop stands completely behind the surfing plane. */
export function outcrop(seed:number,close:boolean,variant:number){
  const m=new Island(seed),r=m.rnd
  const side=r()>.5?1:-1
  const arch=variant===0||variant===4
  const width=close?4.7:10.1
  const count=close?13:19
  if(arch)m.arch(0,width*.77,close?4.25:10.7,0)
  for(let i=0;i<count;i++){
    const u=(i+r())/count,x=(2*u-1)*width
    if(arch&&Math.abs(x)<.51*width)continue
    const peak=Math.max(0,1.1-Math.abs(x/width-side*.28)*1.78)
    const z=(r()-.5)*(close?2.1:6.5)
    const y=arch?.07:peak
    const size=close?.54+.56*r():1.3+r()*1.46
    const h=1.36+(close?.61+2.94*y:1.84+11.7*y)*(.49+.64*r())
    m.shelf(x,-.95,z,size,h,side*h*(.13+.17*r()),i%4?2:1,0)
    if(i%4===0){
      m.shelf(x+size*.22,-1.16,z+size*.54,size*.14,h*.76,side*h*.24,2,6)
    }
  }
  return m.finish()
}
