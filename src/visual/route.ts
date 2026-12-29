import type { Chart } from '../analysis.ts'
import type { Course } from '../course.ts'
import { clamp, lerp, randomStream, smooth } from '../math.ts'
import { average, indexAt, sample } from '../music/curves.ts'
import { beatMix, lockAt } from '../music/timing.ts'
import { dynamics } from '../dynamics.ts'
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

/** The same refrain retains its headland silhouette. A new performance
 * reshapes every column from pitch and energy sampled within the phrase. */
export type Headland={peaks:number[]; height:number; breadth:number; mouths:number; side:number}

function headland(c:Chart,start:number,stop:number,voice:ReturnType<typeof dynamics>){
  const n=9
  const peaks=Array.from({length:n},(_,i)=>{
    const t=lerp(start,stop,(i+.5)/n)
    return clamp(.48+.25*voice.line(t)+.16*voice.weight(t)+.13*voice.rush(t)+.08*voice.voice(t))
  })
  const weight=average(c.bass,start,stop)
  const colour=average(c.centroid,start,stop)
  const melody=average(c.contour,start,stop)
  return {peaks,height:9.1+4.3*colour+2.6*weight+melody*1.7,
    breadth:1.75+1.52*weight+.63*colour,mouths:clamp(1+Math.floor(1.59*weight+1.45*colour),1,3),
    side:peaks[1]+peaks[2]>peaks[6]+peaks[7]?1:-1}
}
export interface IslandSite {
  /** x is the actual anchor. crossing is its projection onto the ride axis. */
  x:number; crossing:number; t:number; section:number; depth:number
  coast:Coast; variant:number; seed:number; yaw:number; scale:number
  height:number; breadth:number; sharpness:number; melody:number; altitude:number
  layer:'foreshore'|'near'|'offshore'|'stacks'|'falls'
  headland?:Headland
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
      coast:p.habitat,blend:p.blend,launch:p.launch,motif:p.motif,visit:p.visit}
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
  const voice=dynamics(c)
  const forms=new Map<number,Headland>()
  const repeated=new Set(sections.filter(s=>s.visit>0).map(s=>s.motif))
  const falls:IslandSite[]=[]
  const phrases=c.phrases
  let last=-Infinity
  // Keep the outside bend open through a quiet verse. Look ahead for
  // recurrent phrases and major releases, so an incidental note cannot
  // steal the space occupied by the next chorus.
  for(const s of sections){
    const motif=s.motif
    const entrance=s.launch||repeated.has(motif)
    const phrasesHere=phrases.filter(p=>p.start>=s.from&&p.start<s.to)
    const stop=phrasesHere.find(p=>p.end>s.from+1.5)?.end??s.to
    const anchors=[{t:s.from,end:Math.min(stop,s.to),priority:entrance},
      ...phrasesHere.filter(p=>p.start-s.from>6).map(p=>({t:p.start,end:p.end,priority:false}))]
    const next=sections[s.index+1]
    for(const [j,a] of anchors.entries()){
      const {t,priority}=a
      if(t>=c.duration-1.6||a.end-t<.25)continue
      const liftSoon=next&&(next.launch||repeated.has(next.motif))&&next.from-t<8.8
      const drive=.64*voice.weight(t+.9)+.36*voice.rush(t+.61)
      if(!priority&&(t-last<13.7||liftSoon||drive<-.32||s.energy<.15))continue
      if(priority&&t-last<4.2)continue
      // Only a reprise of the same phrase reuses the carved shape.
      const id=Math.imul(motif+1,0x54835b)^Math.imul(j+1,0x9e3779b1)
      if(!forms.has(id))forms.set(id,headland(c,t,Math.min(t+8.8,a.end),voice))
      const form=forms.get(id)!
      const seed=(w.seed^id^0x3826bc5)>>>0
      const rand=randomStream(seed)
      const depth=54+rand()*19+4*voice.voice(t+.4)+.153*s.visit
      const crossing=course.worldPosition(t)
      const height=clamp(.84+.19*drive+.25*Number(priority)+.16*s.sharpness,.78,1.36)
      const breadth=clamp(.94+.16*voice.weight(t)+.17*rand(),.87,1.21)
      const x=crossing+14+.32*depth
      falls.push({layer:'falls',x,crossing,t,depth,coast:w.coast,section:s.index,variant:motif,
        seed,scale:1.03+.23*rand(),yaw:.33*(rand()-.5)+.095*voice.line(t+.27),headland:form,
        sharpness:s.sharpness,melody:s.melody,height,breadth,altitude:0})
      last=t
    }
  }
  sites.push(...falls)
  for(const [channel,layer] of (['offshore','near'] as const).entries()){
    const near=layer==='near'
    const rand=randomStream(w.seed^Math.imul(channel+19,0x7371ee7b))
    let vent=-Infinity
    const put=(crossing:number,section:number,ordinal:number)=>{
      const part=sections[section],t=timeAt(crossing)
      const depth=near?31+rand()*16:74+rand()*32
      const energy=average(c.energy,t-.85,t+.85)
      const melody=average(c.contour,t-.71,t+.71)
      const sharpness=clamp(.52*part.sharpness+.48*average(c.roughness,t-.64,t+.64))
      const coast=w.coast
      // The order of silhouettes within a refrain repeats. Their relative
      // mass and inclination reflect the sound at this particular visit.
      const motif=ordinal<0?rand()*127:part.motif*47+ordinal
      const shape=randomStream(w.seed^Math.imul(motif+13,0x6c8e9cf5+channel))
      let variant=Math.floor(shape()*32)
      if(coast==='caldera'){
        if(!near&&crossing-vent>310){variant=3;vent=crossing}
        else variant=1
      }
      const seed=(w.seed^Math.imul(113+channel*288+variant,0x9e3779b1))>>>0
      const scale=near?.59+.26*shape():1.01+.41*shape()
      const height=clamp(.48*part.height+.36*(.58+.74*energy)+.17*melody+
        .23*voice.weight(t)+.12*voice.line(t)+.22*(sharpness-.36),.47,1.41)
      const breadth=(1.16-.37*sharpness)*(.92+.17*shape())
      const yaw=.73*(shape()-.5)+.18*melody
      sites.push({x:crossing+8+.365*depth,crossing,t,depth,coast,section,layer,variant,
        seed,scale,yaw,sharpness,melody,height,breadth,altitude:0})
    }
    const factor=near?1.87:1.16
    for(let d=-340;d<0;d+=factor*96)put(d,0,-1)
    for(const s of sections){
      const count=Math.max(near?0:1,Math.round((s.end-s.start)/(s.spacing*factor)))
      const step=(s.end-s.start)/Math.max(count,1)
      for(let j=0;j<count;j++){
        const placement=(near?.75:.39)+.27*(rand()-.5)
        const proposed=s.start+step*(j+placement)
        // Pull the site toward a nearby attack in its own portion of the phrase.
        let anchor=proposed,score=-Infinity
        for(let i=-5;i<=5;i++){
          const m=proposed+i*step*.041
          if(m<s.start+j*step||m>=s.start+(j+1)*step)continue
          const t=timeAt(m)
          const strength=.43*sample(c.onset,t)+.34*sample(c.expression,t)+.23*sample(c.energy,t)-.013*Math.abs(i)
          if(strength>score){anchor=m;score=strength}
        }
        put(anchor,s.index,j)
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
      const coast=w.coast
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
  const placed=sites.filter(a=>a.layer==='falls'||a.layer==='stacks'||!falls.some(q=>
    Math.abs(a.crossing-q.crossing)<(a.layer==='offshore'?38:49)))
  for(const q of features){
    const site=falls.find(z=>Math.abs(z.t-q.time)<.35)
    if(site?.headland){q.x=site.x;q.depth=site.depth;q.y=site.headland.height*site.height*site.scale}
  }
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
