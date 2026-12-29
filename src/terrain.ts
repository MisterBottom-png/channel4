import { beatMix, lockAt } from './music/timing.ts'
import { Tide } from './flow.ts'
import { average, sample, type Chart } from './analysis.ts'
import { clamp, lerp, randomStream } from './math.ts'
import { RISE_MARGIN, RUN_MARGIN } from './swell.ts'

/** These are durations of a playable descent plus ascent in seconds. They
 * are physical bounds independent of beat count, tempo and meter. */
export const FAST=2.30
export const SLOW=4.62
export const CRUISE=3.42
export const CROSSING_LIMIT=.07
// Leave the full crossing tolerance and one 120 Hz physics step before
// audio stops. The boundary can shape the last face without scheduling
// another crest that the rider cannot reach before the final update.
const FINISH_MARGIN=CROSSING_LIMIT+.01

export type CrestSource='beat'|'bar'|'attack'|'phrase'|'arrival'|'release'|'section'|'lift'|'spacing'
export interface Swell {
  source?:CrestSource
  start:number
  end:number
  height:number
  bottom:number
  dx:number
  split:number
}
export interface Adjustment {
  time:number
  parameter:'pace'|'width'|'slope'|'heightChange'
  requested:number
  applied:number
}
export interface Plan {
  peaks:Swell[]
  smoothing:number
  regularGrid:boolean
  guards:Adjustment[]
  checked?:{landings:number;misses:number;maxHeight:number;maxDrift:number;crossings:number;maxError:number;maxSlope:number;opportunities:number}
  reference?:{
    passes:{expected:number;time:number;height:number;airborne:boolean}[]
    holds:{start:number;end:number}[]
    contacts:{time:number;phase:number;kind:string}[]
  }
  audit?:{
    initial:number[]
    attempts:number
    fallback:boolean
    suppressed:number[]
    failures:{smoothing:number;withoutLifts:boolean;reason:string}[]
  }
}
interface Point {
  t:number
  weight:number
  previous:number
  cost:number
  span:number
}

/** Find a continuous path of safe crests through the complete song. Multiple
 * candidates can compete at a single beat. Unmetered passages may instead
 * follow a phrase boundary, and a neutral path always spans the recording. */
function schedule(c:Chart,smoothing:number) {
  const lastPlayable=c.duration-FINISH_MARGIN
  const finish=(t:number)=>t>lastPlayable&&t<c.duration?c.duration:t
  const events=new Map<number,number>()
  const source=new Map<number,CrestSource>()
  function add(t:number,weight:number,kind:CrestSource='spacing') {
    if(t<FAST||t>c.duration+SLOW)return
    t=finish(t)
    if(!(Number.isFinite(t)&&weight>(events.get(t)??-Infinity)))return
    events.set(t,weight)
    source.set(t,kind)
  }
  for(const [i,t] of c.beats.entries()){
    if(t>c.duration+SLOW)break
    const w=lockAt(c,t)
    if(w<=.14)continue
    const conf=c.tempo[Math.min(i,c.tempo.length-1)].confidence
    // Do not make a wave out of every hi-hat. Only rhythmic outliers
    // should compete with phrase and orchestration evidence.
    const impact=clamp(.65*(c.accent[i]||0)+.35*sample(c.onset,t))
    add(t,w*(.018+conf*(.041+.42*impact**3)),'beat')
  }
  for(const {time:t,strength} of c.attacks??[]){
    const free=1-lockAt(c,t)
    if(free<=.14)continue
    const rise=average(c.energy,t,t+.45)-average(c.energy,t-.49,t)
    add(t,free*(.26+.89*strength**1.5+.32*Math.max(0,rise)),'attack')
  }
  for(const bar of c.bars) {
    const w=lockAt(c,bar.start)
    if(w<=.14)continue
    add(bar.start,w*(.21+.27*bar.meter.confidence+.18*sample(c.onset,bar.start)),'bar')
    let offset=0
    for(const n of bar.meter.groups.slice(0,-1)){
      offset+=n
      const beat=bar.beat+bar.meter.pulses*(offset/bar.meter.numerator)
      const i=Math.floor(beat)
      const t=lerp(c.beats[i],c.beats[i+1],beat-i)
      const confidence=Math.min(w,lockAt(c,t))
      if(confidence>.14)add(t,confidence*(.1+.12*bar.meter.confidence),'bar')
    }
  }
  for(const [i,phrase] of c.phrases.entries()){
    const close=Math.max(c.phrases[i-1]?.cadence??0,phrase.harmonicConfidence??0)
    add(phrase.start,1.21+.53*close+.23*sample(c.onset,phrase.start),'phrase')
  }
  for(const cue of c.cues)add(cue.time,1.44+1.18*cue.strength,cue.kind)
  for(const s of c.sections)add(s.start,s.launch?3.12:2.08+.68*s.novelty,s.launch?'lift':'section')
  // Lifts have first priority. Reserve a crest for an arrival or release
  // whenever enough room remains for *whole* safe swells on both sides.
  // Pairs closer than FAST still drive effects at their original timestamps.
  const mandatory:number[]=[0]
  const fits=(gap:number)=>gap>=FAST&&Math.ceil(gap/SLOW)<=Math.floor(gap/FAST)
  for(const s of c.sections){
    if(s.launch&&s.start<=lastPlayable&&fits(s.start-mandatory[mandatory.length-1]))mandatory.push(s.start)
  }
  if(smoothing===0){
    const sections=new Set(c.sections.map(s=>s.start))
    const anchors=c.cues.map(({time,strength,kind})=>({time,strength,kind}))
    for(const s of c.sections){
      if(s.start>0&&!s.launch&&!anchors.some(e=>Math.abs(e.time-s.start)<.12))
        anchors.push({time:s.start,strength:s.novelty,kind:'arrival'})
    }
    const priority=(e:typeof anchors[number])=>
      e.strength+(e.kind==='arrival'?.25:0)+(sections.has(e.time)?.6:0)
    for(const cue of anchors.sort((a,b)=>priority(b)-priority(a))){
      const t=cue.time
      if(t<FAST||t>lastPlayable||!sections.has(t)&&cue.strength<.31)continue
      let lo=0,hi=mandatory.length
      while(hi-lo>1){
        const mid=(lo+hi)>>1
        if(mandatory[mid]<t)lo=mid
        else hi=mid
      }
      if(fits(t-mandatory[lo])&&(hi===mandatory.length||fits(mandatory[hi]-t)))mandatory.splice(hi,0,t)
    }
  }
  // Fill every interval with a feasible alternative in case no pulse matches.
  const neutral:number[]=[]
  for(let k=1;k<mandatory.length;k++){
    const from=mandatory[k-1],gap=mandatory[k]-from
    const count=clamp(Math.round(gap/CRUISE),Math.ceil(gap/SLOW),Math.floor(gap/FAST))
    for(let i=1;i<count;i++){
      const t=from+gap*i/count
      neutral.push(t)
      add(t,-.013)
    }
    neutral.push(mandatory[k])
  }
  for(let t=mandatory[mandatory.length-1]+CRUISE;t<c.duration+CRUISE;t+=CRUISE){
    add(t,-.013)
    neutral.push(finish(t))
    if(t>lastPlayable)break
  }
  const point=(t:number,w:number):Point=>({t,weight:w,previous:-1,cost:Infinity,span:CRUISE})
  const grid=[point(0,0),...Array.from(events,([t,w])=>point(t,w)).sort((a,b)=>a.t-b.t)]
  grid[0].cost=0
  let best=-1,score=Infinity,anchor=0
  for(let i=1;i<grid.length;i++){
    const current=grid[i]
    while(anchor+1<mandatory.length&&mandatory[anchor+1]<current.t)anchor++
    for(let j=i-1;j>=0;j--){
      const prev=grid[j],span=current.t-prev.t
      if(span>SLOW+1e-8||prev.t<mandatory[anchor])break
      if(!Number.isFinite(prev.cost)||span<FAST-1e-8)continue
      // A whole breath per gesture. Secondary beats still light the surface.
      const target=CRUISE+(.62-sample(c.energy,current.t))*.84/(1+smoothing)
      const regular=(span-target)**2*(.55+1.16*smoothing)
      const shift=(span-prev.span)**2*(.37+1.45*smoothing)
      const cost=prev.cost+regular+shift-current.weight*span/CRUISE
      if(cost<current.cost){
        current.cost=cost
        current.previous=j
        current.span=span
      }
    }
    const endCost=current.cost+(current.t-c.duration)*.34
    if(current.t>=c.duration&&endCost<score){score=endCost;best=i}
  }
  const route:number[]=[]
  if(best>=0&&smoothing<2){
    for(let i=best;i>0;i=grid[i].previous)route.push(grid[i].t)
    route.reverse()
  } else {
    for(const t of neutral)route.push(t)
  }
  route.unshift(0)
  return {route,source,regularGrid:best<0||smoothing>=2}
}

export function crestTimes(c:Chart,smoothing=0) {return schedule(c,smoothing).route}

export function terrain(c:Chart,smoothing=0):Plan {
  const {route,source,regularGrid}=schedule(c,smoothing)
  const guards:Adjustment[]=[]
  const guard=(time:number,parameter:Adjustment['parameter'],requested:number,applied:number)=>{
    if(time>=0&&time<c.duration&&Math.abs(applied-requested)>1e-7){
      guards.push({time,parameter,requested,applied})
    }
    return applied
  }
  const tide=new Tide(c)
  const random=randomStream(c.seed)
  const times:number[]=[]
  for(let i=9;i>0;i--)times.push(-i*route[1])
  for(const t of route)times.push(t)
  const final=route[route.length-1],stride=final-route[route.length-2]
  for(let i=1;i<=11;i++)times.push(final+i*stride)
  const peaks:Swell[]=[]
  let section=0,beat=0,phrase=0
  const soften=smoothing===0?0:smoothing===1?.49:.93
  for(let i=0;i<times.length-1;i++){
    const start=times[i],end=times[i+1],span=end-start
    while(section+1<c.sections.length&&c.sections[section+1].start<=start+.03)section++
    while(beat+1<c.tempo.length&&c.tempo[beat+1].time<=start)beat++
    while(phrase+1<c.phrases.length&&c.phrases[phrase+1].start<=start+.03)phrase++
    const passage=c.sections[section]
    const gesture=c.phrases[phrase]
    const emphasis=Math.abs(passage.start-start)<.071?(passage.launch?1.35:.7*passage.novelty):
      gesture&&Math.abs(gesture.start-start)<.071?.34+.39*(c.phrases[phrase-1]?.cadence??0):0
    const e=average(c.energy,start,end),bass=average(c.bass,start,end),top=average(c.sparkle,start,end)
    const rise=average(c.contour,start,end)
    const tension=average(c.tension,start,end)
    const lead=average(c.anticipation,start,end)
    const resolve=sample(c.release,start)
    const lock=beatMix(lockAt(c,start))
    const expression=c.expression?average(c.expression,start,end):e
    const speed=lerp(.94+.14*expression,clamp((c.tempo[beat].bpm/128)**.21,.94,1.08),lock)
    let pace=(9.5+3.4*passage.energy+1.6*passage.sparkle+1.7*e+1.1*bass+.7*lead+.33*rise)*speed
    const drive=tide.drive((start+end)*.5)*(1-soften)
    pace=lerp(.755*pace,10.48,soften)*(1+.405*drive)
    const prev=peaks[peaks.length-1]
    if(prev){
      const lastPace=prev.dx/(prev.end-prev.start)
      pace=guard(start,'pace',pace,clamp(pace,lastPace-1.6,lastPace+1.6))
    }
    const dx=guard(start,'width',pace*span,clamp(pace*span,26.4,47.5+17*drive))
    const split=lerp(.5,.519+.088*clamp(.17+.45*random()+.25*top-.16*rise),1-soften)
    const height=lerp((2.58+2.52*e+1.43*bass+.5*top+random()*.63+emphasis+
      .49*rise+.48*tension+.75*lead-.19*resolve+.87*drive)*clamp(dx/34,.82,1),5.24,soften)
    const bottom=lerp(.54*(random()*2-1)+.52*(1-e)-.3*lead,.13,soften)
    peaks.push({start,end,dx,split,height,bottom,source:source.get(start)??'spacing'})
  }
  // C1 cosine joins give a maximum slope pi * height / (2 * run). Limit a
  // crest from both sides, including the uphill face of the previous swell.
  for(let i=0;i<peaks.length;i++){
    const a=peaks[i],b=peaks[Math.max(0,i-1)]
    // Even if the two endpoints move towards one another at the same
    // instant as maximum vertical separation, the slope stays bounded.
    const maxY=Math.min(a.bottom+.68*a.dx*a.split,b.bottom+.68*b.dx*(1-b.split))
      -RISE_MARGIN-.68*RUN_MARGIN
    a.height=guard(a.start,'slope',a.height,clamp(a.height,Math.max(a.bottom,b.bottom)+2.71,maxY))
    if(i>0)a.height=guard(a.start,'heightChange',a.height,
      clamp(a.height,Math.min(maxY,b.height-1.78),Math.min(maxY,b.height+1.78)))
  }
  return {peaks,smoothing,regularGrid,guards}
}
