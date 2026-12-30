import type { World } from '../world.ts'
import { lerp, randomStream, TAU } from '../../math.ts'
import { Form, line, arc, material as M, type P, type Path } from './form.ts'

/** A space elevator curving from one headland over the strait. The
 * separated load paths, fins and segmented glazing read in silhouette. */
export function meridian(g:Form,w:World){
  const rnd=randomStream(w.seed^0x36af592)
  const rx=334+72*w.signature.balance,rz=104+65*rnd()
  const bank=31+49*rnd()
  const section=(u:number,offset=0,z=0):P=>{
    const a=3.26-u*3.287,x=Math.cos(a),y=Math.sin(a)
    return [x*(rx+offset)+76*y,(284+offset)*y-59-bank*x,rz*x-54*y+z]
  }
  const span=(r:number,z:number):Path=>u=>section(u,r,z)
  g.tube(M.METAL,span(-3,0),6.2,100,8,.27)
  g.tube(M.METAL,span(13,-8),3.7,100,6,.37)
  g.tube(M.METAL,span(-16,6),2.1,100,6,.64)
  g.tube(M.LAMP,span(-17.7,8),1.27,100,5,.94)
  g.tube(M.LAMP,span(5.2,5),1.19,100,5,.12)
  g.tube(M.CABLE,span(26,-29),.91,100,4,.86)
  const bays=34+Math.round(w.signature.rhythm*12)
  for(let i=0;i<bays;i++){
    const a=i/bays,b=(i+1)/bays
    const cap=i%5===1,part=i%5===2
    g.light(section(a,-17,13),cap?49:20,a,cap?1.13:.76)
    g.light(section(a,8,11),15,a,.66)
    const bend=cap?14:part?9:5.7
    const panel=(start:number,end:number,lo:number,hi:number,z:number,n:number)=>
      g.grid(M.METAL,4,1,(u,v)=>section(lerp(start,end,u),lerp(lo,hi,v),z),n)
    panel(a+.001,b-.0007,-5,bend,6.65,rnd())
    panel(a+.002,b-.0016,-13.5,-8.5,5,rnd())
    const foot=section(a,-15,6),crown=section(a,15,-9)
    g.tube(M.METAL,line(foot,crown),cap?3.4:1.55,1,6,rnd())
    g.tube(M.METAL,line(crown,section(b,1,2)),1.28,1,4,rnd())
    if(cap||part){
      const size=cap?32:19
      g.tube(M.METAL,line(section(a,8,-9),section(a,size,-29)),t=>4.8-3.68*t,1,6,.6)
      // Intermittent bronze butt joints give the arch a back edge.
      const mid=a+.22/bays
      const spine=section(mid,size+2,-19)
      g.tube(M.METAL,line(section(mid,-6,9),spine),t=>5.3-3.1*t,1,6,.86)
      g.tube(M.CABLE,line(spine,section(b,6,-14)),1.28,1,4,.72)
      g.light(spine,21,mid,.61)
      panel(a,mid,-20,9,10,rnd())
      g.tube(M.LAMP,line(section(mid,-19,11),section(mid,7,11)),1.28,1,4,.77)
    }
    if(i%3!==0)g.tube(M.LAMP,u=>section(lerp(a+.002,b-.003,u),-8.8,8.5),.91,3,4,.15+rnd()*.67)
  }
  // Twin flying buttresses. These actually meet the far ridge.
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const u=s<0?.29+i*.018:.82-i*.018
      const root:P=[s*(474+67*i),-29,48-i*35]
      g.tube(M.METAL,arc(section(u),[s*(335+i*49),76,-32],root),t=>2+t*t*9,18,6,.36)
    }
  }
}

function tower(g:Form,x:number,y:number,z:number,r:number,n:number){
  const roof=y*.94
  g.stack(M.CITY,[[x,-16,z,r*1.12,r],[x,roof,z,r*.82,r*.83],[x+r*.08,y,z,.48*r,.59*r],[x+r*.08,y,z,0,0]],6,n,Math.PI/6)
  if(n<.46){
    g.tube(M.LAMP,line([x,y,z],[x,y+r*2,z]),.92,1,4,n)
    g.light([x,y+r*2,z+2],16,n,.69)
  }
  g.light([x,y*.61,z+r],r*3.4,n,.58)
}

export function zenith(g:Form,w:World){
  const rand=randomStream(w.seed^0x112f419)
  const height=211+19*w.signature.sharpness
  for(let i=0;i<103;i++){
    const x=(rand()-.5)*1220,z=-45-rand()*133
    const h=(33+rand()*67)*(.53+.81*Math.exp(-Math.abs(x)/118))*(.8+.28*Math.cos(.027*x))
    tower(g,x,h,z,4.7+rand()*13.8,rand())
  }
  // A pair of cantilevered towers cradles a halo on a working skyway.
  for(const s of [-1,1]){
    const h=height*(s===1?1:.9)
    const core=(t:number):P=>[s*(10.7+40*(1-t)**3+7.5*t**5),h*t,13+25*Math.sin(t*3.8)]
    const main=Array.from({length:13},(_,i):[number,number,number,number,number]=>{
      const t=i/12,thick=2+16*Math.pow(1-t,.67)
      return [...core(t),thick*.85,thick*1.25]
    })
    g.stack(M.CITY,main,9,.9)
    g.tube(M.LAMP,u=>{
      const a=core(u)
      return [a[0]-s*(3+11*(1-u)),a[1],a[2]+3+12*(1-u)]
    },1.46,24,5,.19)
    for(let j=0;j<5;j++){
      const x=s*(36+j*26+rand()*9),y=158-j*23+rand()*23
      tower(g,x,y,7-j*12,8+rand()*8,rand())
      g.tube(M.CABLE,arc([x,y,7-j*12],[x+s*28,y-51,25],[x+s*111,-5,93]),1.52,16,5,.19)
    }
  }
  const ring=(radius:number,y:number,tilt:number):Path=>u=>{
    const a=TAU*u
    return [radius*Math.cos(a),y+radius*(.109*Math.sin(a)+tilt*Math.cos(a)),.63*radius*Math.sin(a)]
  }
  for(const [r,h,k] of [[121,145,.08],[87,162,.08],[177,81,-.079],[39,192,.08]]){
    g.tube(M.METAL,ring(r,h,k),3.4,88,7,.98)
    g.tube(M.LAMP,ring(r+2,h+.85,k),2.45,88,5,r>130?.32:.93)
    const circle=ring(r+5,h+.81,k)
    for(let i=0;i<38;i++)g.light(circle(i/38),31,i/38,.8)
    g.tube(M.LAMP,ring(r*.94,h-5.64,k),.89,88,4,.19)
  }
  g.orb(M.PEARL,[0,181,0],[9,9,9],.47,12)
  g.light([0,181,32],121,.21,1.1)
  for(let i=0;i<3;i++){
    const y=52+i*12
    const bridge:Path=u=>[(u-.5)*1250,y+.142*(u-.5)*150+11*Math.sin(5.75*u+1.94*i),90+153*Math.cos(u*4.4-1.6*i)]
    g.tube(i===0?M.LAMP:M.METAL,bridge,i===0?1.15:2.81,74,5,.45*i)
    for(let j=0;j<22;j++){
      const p=bridge(j/22)
      if(i===0)g.light([p[0],p[1]+2,p[2]+2],28,j/22,.63)
      g.tube(M.METAL,line([p[0],-2,p[2]],p),t=>1.9+t**4*2.7,3,5,.44)
    }
  }
}

/** A chain of copper masts held by a catenary. The tensioned edges
 * stay attached to their spars as the fabric catches the wind. */
export function harp(g:Form,w:World){
  const rand=randomStream(w.seed^0x9ca8235)
  let last:P|undefined
  const forward=w.orbit.side
  for(let i=-5;i<=5;i++){
    const x=i*(104+Math.abs(i)*3),z=18+63*Math.cos(1.09*i)-31*Math.abs(i)
    const h=i===0?211+17*rand()+9*w.signature.voice:202*Math.exp(-(.36-.081*w.signature.voice)*Math.abs(i))+rand()*19
    const mast:Path=u=>[x-forward*h*(.165*u-.068*u*u),h*u,z+23*Math.sin(u*3.4)]
    const tip=mast(1)
    g.tube(M.METAL,mast,u=>1.15+h*.04*(1-u)**1.39,17,7,rand())
    g.orb(M.LAMP,tip,[2.3,3.8,2.3],.65,7,4)
    g.light(tip,31,.1+i*.047,.65)
    if(last){
      const cable=arc(last,[.5*(last[0]+tip[0]),.21*(last[1]+h),z-74],tip)
      g.tube(M.CABLE,cable,.75,17,4,.63)
      g.tube(M.METAL,arc([x-134,13,last[2]],[x-53,59,z-74],[x,11,z]),2.8,17,5,.19)
    }
    last=tip
    for(const dir of [-1,1]){
      const d=dir*forward
      const top=mast(dir===1?.93:.79),low=mast(.088)
      const foot:P=[x+d*(dir===1?.498:.373)*h,h*(dir===1?.237:.154),z-36+84*rand()]
      const outside=arc(top,[foot[0]+d*h*.076,h*.61,foot[2]-16],foot)
      const inside=arc(top,[low[0]+d*.073*h,h*.42,z+12],low)
      g.grid(M.CLOTH,15,12,(u,v)=>{
        const a=inside(u),b=outside(u)
        const belly=h*Math.sin(v*Math.PI)*Math.sin(2.84*u)*(.092+.064*w.signature.volume)
        return [lerp(a[0],b[0],v),lerp(a[1],b[1],v)+belly*.31,lerp(a[2],b[2],v)+belly]
      },(rand()+i+6)*.071)
      g.tube(M.METAL,outside,1.38,15,5,rand())
      g.light(foot,33,.47+i*.059,.72)
      // Thin stays over the cloth carry light from the mast to the spar.
      for(let j=1;j<=4;j++){
        const a=outside(j*.21),b=inside(j*.21)
        const z=lerp(a[2],b[2],.5)+h*.28*Math.sin(j*.21*Math.PI)
        const cord=arc(a,[(a[0]+b[0])*.5,(a[1]+b[1])*.5+h*.067,z],b)
        g.tube(M.CABLE,cord,.59,7,4,.58)
        g.light(a,14,j*.19,.41)
      }
      g.tube(M.CABLE,inside,1.02,15,4,rand())
      g.tube(M.CABLE,line(foot,[x+d*.61*h,-8,foot[2]+32]),1,1,5,rand())
      g.tube(M.LAMP,line(foot,low),.96,2,4,rand())
    }
    // A long pennant near the masthead.
    g.grid(M.CLOTH,17,1,(u,v)=>[tip[0]+forward*u*h*.206,tip[1]-1-h*(.034*v*(1-u)+.012*Math.sin(u*8)),tip[2]+12*u],.946)
  }
}
