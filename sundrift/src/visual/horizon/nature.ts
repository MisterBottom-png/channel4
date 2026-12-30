import type { World } from '../world.ts'
import { clamp, lerp, randomStream, TAU, smooth } from '../../math.ts'
import { Form, arc, material as M, type P, type Path } from './form.ts'

/** One sprawling tree. The trunk splits below the crown, so the sky
 * between roots, boughs and falling blossoms stays open even in profile. */
export function everflower(g:Form,w:World){
  const rand=randomStream(w.seed^0x99a3f07)
  const lean=(rand()-.5)*53+21*(w.signature.voice-.5)
  const trunk:Path=u=>[lean*u+16*Math.sin(u*6.57),169*u,9*Math.sin(u*7.7)]
  g.tube(M.BARK,trunk,t=>8+33*(1-t)**3,21,12,.34)
  for(let i=0;i<11;i++){
    const a=TAU*i/11
    const radius=60+78*rand()
    const base:P=[Math.cos(a)*radius,-6,Math.sin(a)*radius*.68]
    const root=arc(base,[base[0]*.39,14+rand()*39,base[2]*.74],trunk(.48+rand()*.28))
    g.tube(M.BARK,root,t=>3+18*(1-t)**1.39,14,7,rand())
    g.tube(M.CABLE,u=>{
      const c=root(u)
      return [c[0]+2,c[1]+4,c[2]+9]
    },.89,12,4,.83)
  }
  for(let i=0;i<8;i++){
    const vein:Path=t=>{
      const [x,y,z]=trunk(t),a=i*TAU/8+t*4.85
      const r=10+33*(1-t)**3
      return [x+Math.cos(a)*r,y,z+Math.sin(a)*r]
    }
    g.tube(M.BARK,vein,t=>1.87+6.82*(1-t),19,6,rand())
    if(i%2===1)g.tube(M.LAMP,t=>{
      const p=vein(t)
      return [p[0],p[1],p[2]+5]
    },.81,18,4,.57)
  }
  const bough=(root:P,tip:P,size:number,order:number)=>{
    const start=arc(root,[lerp(root[0],tip[0],.82),lerp(root[1],tip[1],.21),lerp(root[2],tip[2],.54)],tip)
    g.tube(M.BARK,start,u=>1+size*.22*(1-u)**1.26,9,6,rand())
    const [x,y,z]=tip
    const shade=.27+.28*rand()+.41*smooth(102,229,y)
    g.orb(M.CANOPY,[x,y-4,z],[size*1.12,size*.37,size*.88],shade,11,6,.24*(rand()-.5),.22)
    for(let i=0;i<7;i++){
      const a=i/7*TAU
      const r=size*(.35+.23*rand()),tx=x+size*.755*Math.cos(a),tz=z+size*.59*Math.sin(a)
      g.orb(M.BLOOM,[tx,y+size*(.16+.076*Math.sin(1.7*i)),tz],[r,.41*r,.73*r],shade+.11*rand(),7,4,.42*(rand()-.5),.26)
      // Attach the glints and seed fall to the actual edge of the canopy.
      if(tz>0){
        const phase=(.83+Math.sin(7.7*tx+3.1*tz))*.493+.086
        g.light([tx,y+3,tz+r*.64],38,phase,.78)
        g.light([tx,y-1,tz+r*.78],6.1,phase,1.25,true)
      }
      if(i%2===0){
        const bottom=y-17-rand()*49
        const lace=arc([tx,y,tz],[tx+.06*size,bottom+9,tz+9],[tx-2,bottom,tz+6])
        g.tube(M.LEAF,lace,t=>1.28-t,6,4,.23+rand()*.32)
        g.orb(M.PEARL,lace(.99),[1.82,3.8,1.8],rand(),5,4)
        g.light(lace(.995),16,i/7,.89)
      }
    }
    for(let i=0;i<3;i++){
      const x2=x+size*(rand()-.5),z2=z+size*(rand()-.5)
      const off:P=[x2,y+size*(.26+.2*rand()),z2]
      g.orb(M.BLOOM,off,[size*.57,size*.245,size*.51],.61+rand()*.39,8,5,.3*(rand()-.5),.21)
    }
    if(order===1){
      for(const s of [-1,1]){
        const end:P=[x+s*size*.65,y-4,z+8]
        g.tube(M.BARK,arc(start(.43),[x+s*25,y-36,z+2],end),t=>3.2-2*t,6,5,.25)
      }
    }
  }
  for(let i=0;i<14;i++){
    const a=i*2.399963,span=87+69*rand()+17*w.signature.voice,h=108+i*5+12*rand()
    bough(trunk(.34+i*.024),[lean*.55+span*Math.cos(a),h,span*.63*Math.sin(a)],32+27*rand(),1)
  }
  for(let i=0;i<6;i++)bough(trunk(.71),[lean+80*Math.cos(i*1.047),181+11*rand(),62*Math.sin(i*1.047)],47+17*rand(),2)
  bough(trunk(.86),[lean,204,8],51,2)
}

/** A ribbed logarithmic shell grown through a fan of living coral. */
export function pearl(g:Form,w:World){
  const rand=randomStream(w.seed^0x274fc9a1)
  const sweep=TAU*(1.69+rand()*.13+.11*w.signature.balance),offset=.085+sweep
  const coil=(u:number,v:number,extra=0):P=>{
    const a=offset-u*sweep,q=TAU*v
    const r=137*Math.exp((u-1)*sweep*.238)
    const section=6+.541*r+extra
    const outer=r+section*Math.cos(q)
    return [outer*Math.cos(a),63+outer*Math.sin(a),section*Math.sin(q)*.93+50-76*u]
  }
  g.grid(M.SHELL,143,23,coil,.58)
  for(let i=4;i<=41;i++){
    const u=i/41
    g.tube(i%3===0?M.LAMP:M.PEARL,v=>coil(u,v,1.05),.28+.95*u,22,4,i/41)
    g.light(coil(u,.213,2.36),14+u*26,u,.99)
  }
  g.tube(M.LAMP,u=>coil(u,.231,1.53),1.33,128,5,.23)
  g.tube(M.SHELL,u=>coil(1,u),4.4,39,7,.2)
  g.orb(M.PEARL,[6,63,56],[17,17,17],.61,18,12)
  g.light([6,63,81],117,.23,1.39)
  g.light([6,63,82],59,.41,1.23)
  // Corals are modelled on both sides of the spiral, with the brightest
  // polyps riding the outer forks. Keep the centre of the shell visible.
  function fork(base:P,size:number,direction:number,n:number){
    const t=direction
    const end:P=[base[0]+size*Math.sin(t),base[1]+size*Math.cos(t),base[2]+size*.53*(rand()-.5)]
    g.tube(M.CORAL,arc(base,[base[0],base[1]+size*.63,base[2]],end),u=>size*(.17-.066*u),4,5,rand())
    if(n===0){
      const k=rand()
      g.orb(M.PEARL,end,[2.4,3.1,2.4],k,5,4)
      g.light([end[0],end[1],end[2]+3],16,k,1.1)
      return
    }
    const spread=.41+.28*rand()
    for(const s of [-1,1])fork(end,size*(.58+.21*rand()),clamp(t+s*spread,-1.34,1.34),n-1)
  }
  for(let i=0;i<13;i++){
    const sign=i%2?1:-1
    const x=(92+rand()*235)*sign
    fork([x,-10,(rand()-.45)*125],(21+rand()*28)*(.63+.45*Math.abs(x)/206),.33*sign,3)
  }
}

/** A split glacier with a vault cut right through the tongue. Layers of
 * blue ice follow the curve, with angular broken steps at both abutments. */
export function vault(g:Form,w:World){
  const rand=randomStream(w.seed^0x9313dc7)
  const span=180+60*w.signature.balance
  const crown=146+23*rand()+17*(w.signature.low-.5)
  const profile=(u:number,v:number,z:number):P=>{
    const a=3.31-3.54*u
    const cap=Math.sin(Math.PI*u)
    const cut=1+.032*Math.sin(13*a)+.019*Math.sin(17*a+z*.04)
    const tilt=.54+.73*u
    const x=(span-54+v*(63+102*(1-cap)))*Math.cos(a)-54*cap+z*.55
    const y=crown*Math.sin(a)*cut-19+v*(63+106*Math.max(0,.64-u))+11*Math.sin(7*u+v+z*.011)
    return [x,y*tilt,z+31*Math.cos(a*2.7)]
  }
  g.grid(M.ICE,45,7,(u,v)=>profile(u,v,48),.43)
  g.grid(M.ICE,45,7,(u,v)=>profile(u,v,-47),.31)
  g.grid(M.ICE,45,8,(u,v)=>profile(u,0,lerp(-47,48,v)),.13)
  g.grid(M.CRYSTAL,45,8,(u,v)=>profile(u,1,lerp(-47,48,v)),.82)
  const blade=(x:number,y:number,z:number,h:number,r:number,lean:number)=>{
    const a=lean*h
    g.stack(M.CRYSTAL,[[x,y,z,r,1.3*r],[x+.67*a,y+h*.68,z+4,r*.89,r*.91],
      [x+a,y+h*.93,z,r*.38,r*.41],[x+a+.56*r,y+h,z+4,0,0]],5,rand(),rand()*TAU)
  }
  for(let i=0;i<38;i++){
    const u=i/38,p=profile(u,1,rand()*85-42)
    blade(p[0],p[1]-26,p[2],28+rand()*49*(.68+u*.36),8+rand()*19,.13+u*.24)
    if(u<.13||u>.89)continue
    for(let j=0;j<3;j++){
      const foot=profile(u+.027*rand(),.05,rand()*94-45)
      blade(...foot,-(13+rand()**2*47),1.6+rand()*5,-.05)
    }
  }
  for(const s of [-1,1])for(let i=0;i<37;i++){
    const d=rand()
    const x=s*(162+d*296)
    blade(x,-12,rand()*158-74,(.46+.63*rand())*(212-126*d),12+rand()*32,.31*s+.09)
  }
  // Cracks branch down into the underside from different layers of ice.
  for(let i=0;i<18;i++){
    const u=.13+.73*(i+rand())/18
    const base=.54+.46*rand(),slope=.07*(rand()-.5)
    const path=(v:number,split=0)=>profile(u+v*slope+.006*Math.sin(13*v+i)+split,v,49)
    g.tube(M.LAMP,t=>path(base*t),t=>.71-.48*t,11,3,u)
    g.tube(M.LAMP,t=>path(base*(.39+.32*t),t*.026),.27,5,3,u)
    g.light(path(.31),49,u,.73)
    g.light(path(.02),38,u,.8)
  }
}

/** The lava follows the valleys of the same eroded cone that carries it.
 * The crater divides into a far wall, an incandescent bed and a near lip. */
export function ventHeight(w:World){return 141+19*w.signature.heat}

export function crucible(g:Form,w:World){
  const rand=randomStream(w.seed^0x8bef946)
  const phase=rand()*TAU,height=ventHeight(w)
  const cone=(a:number,t:number):P=>{
    const rift=.091*Math.cos(a*13+t*3)+.053*Math.cos(21*a-t*5+phase)+.044*Math.sin(a*7-t*1.7)
    const r=(53+283*t**1.49)*(1+rift)
    const lip=6.9*Math.sin(a*5+phase)+4.2*Math.sin(a*9)+6*Math.cos(3*a)-18*Math.sin(a)
    const y=height*(1-t)-12*t+lip+rift*118*t
    return [Math.cos(a)*r+36*t,y,Math.sin(a)*r*.69]
  }
  g.grid(M.STONE,128,24,(u,v)=>cone(u*TAU,v),.78)
  g.grid(M.MAGMA,96,6,(u,v)=>{
    const a=TAU*u,[x,y,z]=cone(a,0)
    return [x*(1-v),y+(height-13-y)*v,z*(1-v)]
  },.48)
  for(let i=0;i<27;i++){
    const start=(i+.28+rand()*.41)/27*TAU
    const width=i%4===0?2.54:1.04
    const len=.21+.88*rand()
    const path=(u:number,s:number,diverge=0):P=>{
      const t=u*len
      const angle=start+diverge+.073*Math.sin(8*t+i*3)+.026*Math.sin(29*t+i)
      const [x,y,z]=cone(angle,t)
      return [x+Math.cos(angle)*s,y+s,z+Math.sin(angle)*s]
    }
    g.tube(M.MAGMA,u=>path(u,1.6),t=>width*(1.49-.98*t),36,5,rand())
    for(let j=0;j<4;j++)g.light(path(.047+.152*j,3.6),36-3*j,i/27,.47)
    if(i%2===0)g.tube(M.MAGMA,u=>path(.47+.41*u,1.61,.12*u),u=>1.35-u,14,4,rand())
  }
  g.light([0,height+9,36],142,.54,1.68)
  g.light([0,height+2,46],81,.84,1.63)
  // The particles are ballistic. Their initial positions are attached to
  // the vent and only the spray and upper ash billow react to a hit.
  for(let i=0;i<97;i++){
    const angle=rand()*TAU,r=rand()*38
    g.orb(M.EMBER,[r*Math.cos(angle),height+rand()*12,r*.7*Math.sin(angle)],[.98,2.1,1.14],rand(),4,3)
  }
}
