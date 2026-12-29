import type { Chart } from '../analysis.ts'
import type { Course } from '../course.ts'
import { clamp, lerp, randomStream, smooth } from '../math.ts'
import { average, indexAt, sample } from '../music/curves.ts'
import { beatMix, lockAt } from '../music/timing.ts'
import { landmarks } from './staging.ts'
import { worldFor, type Coast } from './world.ts'

/** Outside the two ends of the playable course we still need scenery to
 * the edge of the widest field of view. There is no lap or ride-time modulo. */
export function depthRanges(distance:number){
  return [
    {span:Math.ceil(distance+1370),start:0,end:155,left:440,density:1.55},
    {span:Math.ceil(distance+2070),start:155,end:257,left:690,density:.88},
    {span:Math.ceil(distance+3260),start:257,end:430,left:1020,density:.48},
  ]
}

export interface IslandSite {
  /** x is the actual anchor. crossing is its projection onto the ride axis. */
  x:number; crossing:number; t:number; section:number; depth:number
  coast:Coast; variant:number; seed:number; yaw:number; scale:number
  height:number; breadth:number; sharpness:number; melody:number; altitude:number
  layer:'foreshore'|'near'|'offshore'|'stacks'|'air'
}

function localSpacing(c:Chart,start:number,end:number){
  // In free time the attack curve is the only rhythmic influence. A spurious
  // grid in a cadenza therefore cannot change the spacing between islands.
  let score=0,steps=0
  for(let t=start;t<end;t+=.25){
    const strong=beatMix(lockAt(c,t))
    const onset=.62*smooth(.018,.19,sample(c.onset,t))+.38*sample(c.expression,t)
    const p=c.tempo[Math.max(0,Math.min(c.tempo.length-1,indexAt(c.beats,t)))]
    score+=lerp(onset,.29*onset+.71*smooth(61,188,p?.bpm??0),strong)
    steps++
  }
  return lerp(124,67,clamp(score/Math.max(1,steps)))
}

function design(c:Chart,course:Course) {
  const w=worldFor(c)
  const length=course.worldPosition(c.duration)
  const ranges=depthRanges(length)
  const sections=w.passages.map((p,i)=>{
    const start=course.worldPosition(p.start),end=course.worldPosition(p.end)
    const energy=average(c.energy,p.start,p.end)
    const edge=average(c.roughness,p.start,p.end)
    const melody=average(c.contour,p.start,p.end)
    const height=clamp(.65+.57*energy+.26*(energy-w.signature.volume),.54,1.36)
    const sharpness=clamp(.76*edge+.24*average(c.centroid,p.start,p.end)+.46*(edge-w.signature.edge))
    const spacing=localSpacing(c,p.start,p.end)
    return {start,end,from:p.start,to:p.end,index:i,energy,melody,height,sharpness,spacing,
      coast:p.habitat,blend:p.blend,launch:p.launch}
  })
  // Inverse of the existing course and current. Include exact section
  // endpoints and keep lookup independent of the order of subsequent seeks.
  const times=[...new Set([0,c.duration,...sections.map(s=>s.from),
    ...Array.from({length:Math.ceil(c.duration*2)},(_,i)=>i/2)])].sort((a,b)=>a-b)
  const x=times.map(t=>course.worldPosition(t))
  const timeAt=(m:number)=>{
    let a=0,b=x.length-1
    while(a+1<b){
      const k=(a+b)>>1
      if(m<x[k])b=k
      else a=k
    }
    return lerp(times[a],times[b],clamp((m-x[a])/Math.max(1e-4,x[b]-x[a])))
  }
  const ridge=x.map((_,i)=>{
    const t=times[i]
    const note=average(c.contour,t-1.42,t+1.42)
    const energy=average(c.energy,t-1.68,t+1.68)
    const voice=average(c.voicing,t-1.4,t+1.4)
    const sharp=average(c.roughness,t-1.13,t+1.13)
    return clamp(.74+.41*energy+.36*note*(.6+.4*voice)+.15*(sharp-w.signature.edge),.56,1.42)
  })
  const sites:IslandSite[]=[]
  for(const [channel,layer] of (['offshore','near','air'] as const).entries()){
    const near=layer==='near',air=layer==='air'
    const rand=randomStream(w.seed^Math.imul(channel+19,0x7371ee7b))
    let portal=-Infinity,vent=-Infinity,previous:Coast|undefined
    const put=(crossing:number,section:number,ordinal:number)=>{
      const part=sections[section],t=timeAt(crossing)
      const depth=air?49+rand()*99:near?26+rand()*19:65+rand()*39
      const energy=average(c.energy,t-.85,t+.85)
      const melody=average(c.contour,t-.71,t+.71)
      const sharpness=clamp(.52*part.sharpness+.48*average(c.roughness,t-.64,t+.64))
      const weight=clamp(part.blend+.18*(energy-w.signature.volume),.08,.87)
      let coast=rand()<weight?part.coast:w.coast
      if(ordinal===0&&!near&&!air&&part.blend>.29)coast=part.coast
      else if(previous===coast&&rand()<.42)coast=w.order[1+Math.floor(rand()*2)]
      previous=coast
      const draw=Math.floor(rand()*32)
      let variant=draw
      if(!air){
        if(coast==='arches'||coast==='city'){
          if(!near&&crossing-portal>312&&(coast==='city'||draw%4===0)){
            variant=4
            portal=crossing
          }else if(variant%4===0)variant++
        }
        if(coast==='caldera'){
          if(!near&&crossing-vent>188){variant=3;vent=crossing}
          else variant=1
        }
      }else variant=rand()<(coast==='city'||coast==='arches'?.16:.53)?3:draw%3
      // Only a bounded set of high-detail specimens is retained. The position,
      // angle and proportions of each placement depend on this exact passage.
      const family=air?variant:coast==='arches'?variant%4:coast==='city'?+(variant===4):
        coast==='caldera'?+(variant%3===0):coast==='glacier'?variant%2:0
      const id=w.order.indexOf(coast)
      const sampleId=family*3+Math.floor(rand()*(air?2:3))
      const seed=(w.seed^Math.imul(113+channel*288+id*31+sampleId,0x9e3779b1))>>>0
      const scale=air?.8+.95*rand():near?.55+.38*rand():.93+.63*rand()
      const height=clamp(.62*part.height+.38*(.58+.74*energy)+
        .2*melody+.19*(rand()-.5)+.22*(sharpness-.36),.5,1.42)
      const breadth=(1.16-.37*sharpness)*(.92+.17*rand())
      const yaw=.86*(rand()-.5)
      const altitude=air?7.2+(.053+.077*rand()+.027*melody)*(24+depth):0
      sites.push({x:crossing+8+.365*depth,crossing,t,depth,coast,section,layer,variant,
        seed,scale,yaw,sharpness,melody,height,breadth,altitude})
    }
    const factor=air?1.64:near?1.35:1
    for(let d=-340;d<0;d+=factor*96)put(d,0,-1)
    for(const s of sections){
      const count=Math.max(air&&s.end-s.start<59?0:1,Math.round((s.end-s.start)/(s.spacing*factor)))
      const step=(s.end-s.start)/Math.max(count,1)
      for(let j=0;j<count;j++){
        const placement=(near?.67:air?.48:.35)+.32*(rand()-.5)
        put(s.start+step*(j+placement),s.index,j)
      }
    }
    for(let d=length+63;d<length+660;d+=factor*93)put(d,sections.length-1,-1)
  }
  // Two independent depth lanes. A small outcrop might frame one phrase
  // in four. Offshore stacks cast longer silhouettes through the sea mist.
  for(const layer of ['foreshore','stacks'] as const){
    const close=layer==='foreshore'
    const rand=randomStream(w.seed^(close?0x641661:0x7ffc012))
    let i=0
    for(let d=(close?112:-116)+rand()*74;d<length+(close?101:356);){
      while(i+1<sections.length&&sections[i+1].start<=d)i++
      const part=sections[i],t=timeAt(d)
      const depth=close?14+rand()*5.1:119+rand()*18
      const crossing=d
      const coast=part.blend>rand()?part.coast:w.coast
      const variant=Math.floor(rand()*7)
      const seed=(w.seed^Math.imul((close?5231:9284)+variant,0x243f6a89))>>>0
      const sharpness=part.sharpness
      const scale=close?.68+rand()*.21:1.04+rand()*.53
      sites.push({x:d+8+.365*depth,crossing,t,depth,coast,section:i,layer,variant,
        seed,scale,yaw:(rand()-.5)*.51,sharpness,melody:part.melody,altitude:0,
        height:clamp(part.height,.72,1.18),breadth:1.14-.35*sharpness})
      d+=part.spacing*(close?2.45+rand()*1.7:1.27+.79*rand())
    }
  }
  const features=landmarks(c,course,w)
  // Leave the main silhouette room to unfold against the sky.
  const placed=sites.filter(a=>a.layer!=='air'||!features.some(q=>Math.abs(a.x-q.x)<55))
  return {length,ranges,sections,landmarks:features,sites:placed,ridge:{x,times,height:ridge}}
}

export type Route=ReturnType<typeof design>
const cache=new WeakMap<Chart,Route>()
export function routeFor(c:Chart,course:Course){
  let route=cache.get(c)
  if(!route){route=design(c,course);cache.set(c,route)}
  return route
}

export function skyline(route:Route,distance:number){
  const {x,height}=route.ridge
  let i=0,j=x.length-1
  while(i+1<j){
    const k=(i+j)>>1
    if(distance<x[k])j=k
    else i=k
  }
  return lerp(height[i],height[j],smooth(x[i],x[j],distance))
}
