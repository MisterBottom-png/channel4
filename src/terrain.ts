import { decisions, type RideDecision, type Offer } from './decisions.ts'
import type { Release } from './release.ts'
import { beatMix, lockAt } from './music/timing.ts'
import { offers, phraseShape } from './arrange.ts'
import { dynamics } from './dynamics.ts'
import { Tide } from './flow.ts'
import { average, sample, type Chart } from './analysis.ts'
import { clamp, lerp, smooth } from './math.ts'
import { RISE_MARGIN, RUN_MARGIN } from './swell.ts'

/** These are durations of a playable descent plus ascent in seconds. They
 * are physical bounds independent of beat count, tempo and meter. */
export const FAST=2.18
export const SLOW=5.75
export const CRUISE=3.42
export const CROSSING_LIMIT=.07
// Leave the full crossing tolerance and one 120 Hz physics step before
// audio stops. The boundary can shape the last face without scheduling
// another crest that the rider cannot reach before the final update.
const FINISH_MARGIN=CROSSING_LIMIT+.01

export type CrestSource='beat'|'bar'|'attack'|'phrase'|'arrival'|'release'|'section'|'lift'|'accent'|'bass'|'return'|'gesture'|'spacing'
export interface Swell {
  source?:CrestSource
  echo?:number
  start:number
  end:number
  height:number
  bottom:number
  dx:number
  split:number
  downCurve:number
  upCurve:number
}
export interface Adjustment {
  time:number
  parameter:'pace'|'width'|'slope'|'heightChange'
  requested:number
  applied:number
}
export interface Plan {
  peaks:Swell[]
  decisions?:RideDecision[]
  smoothing:number
  regularGrid:boolean
  guards:Adjustment[]
  checked?:{landings:number;misses:number;maxHeight:number;maxDrift:number;crossings:number;maxError:number;maxSlope:number;opportunities:number}
  valleys?:{
    syncable:number
    adjusted:number
    before70ms:number
    after70ms:number
    rejection?:string
    checks:{proposed:number;rejection:string|null}[]
    changes:{index:number;target:number;from:number;to:number;fill:number;bend:number}[]
  }
  reference?:{
    releases?:Release[]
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
  repeats:number
  target:number
  variety:number
  refrain:number
}

/** Find a continuous path of safe crests through the complete song. Multiple
 * candidates can compete at a single beat. Unmetered passages may instead
 * follow a phrase boundary, and a neutral path always spans the recording. */
function schedule(c:Chart,smoothing:number,shape=dynamics(c),voice=phraseShape(c)) {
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
  const bids=new Map<number,Offer>()
  for(const [t,{weight,event}] of offers(c,events,bids)){
    const kind=event.type
    add(t,weight,source.get(t)??(kind==='bass'||kind==='return'?kind:kind==='attack'?'accent':'gesture'))
  }
  // Lifts have first priority. Reserve a crest for an arrival or release
  // whenever enough room remains for *whole* safe swells on both sides.
  // Pairs closer than FAST still drive effects at their original timestamps.
  const mandatory:number[]=[0]
  const fits=(gap:number)=>gap>=FAST&&Math.ceil(gap/SLOW)<=Math.floor(gap/FAST)
  for(const s of c.sections){
    if(s.launch&&s.start<=lastPlayable&&fits(s.start-mandatory[mandatory.length-1]))mandatory.push(s.start)
  }
  if(smoothing===0){
    // When several independent sections establish a cycle, its internal
    // returns can outrank a lone bar. Reserve no slot in a doubtful clock.
    const cycles=c.listening?.story?.cycles??[]
    const sections=new Set(c.sections.map(s=>s.start))
    const anchors=c.cues.map(({time,strength,kind})=>({time,strength,kind}))
    for(const s of c.sections){
      if(s.start>0&&!s.launch&&!anchors.some(e=>Math.abs(e.time-s.start)<.12))
        anchors.push({time:s.start,strength:s.novelty,kind:'arrival'})
    }
    for(const block of cycles){
      if(block.support<.56||block.consistency<.47)continue
      for(const entry of block.entries){
        if(lockAt(c,entry.start)<.65)continue
        const level=.68*block.support+.32*entry.support
        if(level<=.41)continue
        add(entry.start,1.42+level,source.get(entry.start)??'phrase')
        if(anchors.some(e=>Math.abs(e.time-entry.start)<.12))continue
        const priority=block.support>.86&&entry.support>.56?1.77:1.04
        anchors.push({time:entry.start,strength:priority*level,kind:'arrival'})
      }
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
    const minimum=Math.max(Math.ceil(gap/SLOW),from===0&&gap>4.6?2:1)
    const count=clamp(Math.round(gap/CRUISE),minimum,Math.floor(gap/FAST))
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
  // Hear a gesture ahead of the board. A sustained entrance leaves time to
  // glide. Busy answers on the back of a phrase can link several short faces.
  // The target follows relative energy, attack density and melodic direction.
  const extent=(t:number)=>{
    const a=t+1.36
    const breathing=shape.weight(a)*.58+shape.rush(a)*.52
    const climb=shape.line(a)-shape.line(t-.4)
    const drop=source.get(t)==='lift'
    if(drop)return 3.19-.32*breathing
    const onset=source.get(t)==='phrase'||source.get(t)==='section'
    const movement=clamp(Math.abs(climb)+Math.abs(breathing)+Math.abs(shape.voice(t)))
    return clamp(CRUISE+.59*(.62-sample(c.energy,a))-.91*breathing+.62*climb+
      movement*(onset?.88:-.38)+.54*sample(c.anticipation,a),FAST,SLOW)
  }
  const point=(t:number,w:number):Point=>{
    const detail=smoothing===0?voice?.aim(t):undefined
    const peak=source.get(t)==='lift'
    return {t,weight:w,previous:-1,cost:Infinity,span:CRUISE,repeats:0,
      target:clamp(extent(t)+(peak?0:detail?.length??0),FAST,SLOW),
      variety:detail?.variety??.5,refrain:detail?.repeat??0}
  }
  const grid=[point(0,0),...Array.from(events,([t,w])=>point(t,w)).sort((a,b)=>a.t-b.t)]
  const lifts=new Set(c.sections.filter(s=>s.launch).map(s=>s.start))
  function trace(prior?:number[]){
    grid[0].cost=0
    const reprises=prior&&voice?grid.map(g=>voice.repriseAim(g.t,prior,lifts)):undefined
    let best=-1,score=Infinity,anchor=0
    for(let i=1;i<grid.length;i++){
      const current=grid[i]
      if(prior){current.cost=Infinity;current.span=CRUISE;current.previous=-1;current.repeats=0}
      while(anchor+1<mandatory.length&&mandatory[anchor+1]<current.t)anchor++
      for(let j=i-1;j>=0;j--){
        const prev=grid[j],span=current.t-prev.t
        if(span>SLOW+1e-8||prev.t<mandatory[anchor])break
        if(!Number.isFinite(prev.cost)||span<FAST-1e-8||!j&&span>4.6)continue
        const peak=source.get(current.t)==='lift'
        const landing=prev.previous>=0&&source.get(grid[prev.previous].t)==='lift'
        const target=lerp(peak?4.26:landing?Math.max(3.76,prev.target):prev.target,CRUISE,smoothing*.83)
        // Let two accents rhyme, then give the next phrase room to answer.
        // Keep a continuity cost for extreme jumps and in the safety pass.
        const repeats=Math.abs(span-prev.span)<.21 ? prev.repeats+1 : 0
        const regular=(span-target)**2*(.49+1.1*smoothing)
        const jump=Math.max(0,Math.abs(span-prev.span)-1.72)
        const shift=.27*jump*jump+smoothing*(span-prev.span)**2
        const repeated=!smoothing&&c.phrases.length&&repeats>=2?Math.min(3,.8*(repeats-1)):0
        // Repeating proportions can be intentional. When the arrangement
        // changes strongly, prefer a different but still reachable span.
        const vary=(.83+.34*prev.variety)*(1-.48*prev.refrain)
        const reward=current.weight*(current.weight>.94?.72:1)
        const ordinary=!smoothing&&!peak&&!landing&&source.get(prev.t)!=='lift'
        const ref=ordinary?reprises?.[j]:undefined
        const aligned=ordinary?reprises?.[i]:undefined
        const enter=aligned?aligned.weight*(1-smooth(.08,.57,Math.abs(aligned.phase))):0
        const follow=ref?ref.weight*(Math.min(1.34,.71*(span-ref.span)**2)-.67-
          .84*(1-smooth(.08,.57,Math.abs(ref.phase+span-ref.span)))):0
        // Most unmarked troughs arrive near the middle of a face. Favor
        // audible releases where an ordinary descent leaves enough room.
        // Geometry fitting later uses the actual moving bottom and inputs.
        const support=ordinary&&voice?.usesScore ? .73*voice.valley(prev.t,span):0
        const cost=prev.cost+regular+shift+repeated*vary+follow-.96*enter-support-reward*span/CRUISE
        if(cost<current.cost){
          current.repeats=repeats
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
    return {route,best}
  }
  const first=trace()
  const {route,best}=first.best>=0&&!smoothing&&voice?.usesScore&&voice.returns?trace(first.route):first
  return {route,source,regularGrid:best<0||smoothing>=2,
    reasons:decisions(c,route,lastPlayable,FAST,bids,mandatory,events)}
}

export function crestTimes(c:Chart,smoothing=0) {return schedule(c,smoothing).route}

/** A small shift of the low point divides the same horizontal run between
 * the two faces. Invert the slope bound used by terrain(), including the
 * entire horizontal and vertical motion budget. Never move a crest. */
export const SPLIT_TRAVEL=.086
export function divideRun(a:Swell,b:Swell,proposed:number){
  const minRun=(height:number,q:number)=>RUN_MARGIN+(height-a.bottom+RISE_MARGIN)*(1+q*q)/.68
  const lo=Math.max(.39,Math.max(11.62,minRun(a.height,a.downCurve))/a.dx,a.split-SPLIT_TRAVEL)
  const hi=Math.min(.61,1-Math.max(11.62,minRun(b.height,a.upCurve))/a.dx,a.split+SPLIT_TRAVEL)
  return lo<hi?clamp(proposed,lo,hi):a.split
}

/** Keep the moving envelope and 2.71 height floor intact. When an
 * ordinary wave is only a little too steep for a rhythmic bottom, we may
 * let the shorter side straighten slightly and the trough fill in by up
 * to 7% of the smaller face. Leave the protected lift geometry alone. */
export function fitFace(a:Swell,b:Swell,proposed:number) {
  const ordinary=divideRun(a,b,proposed)
  const make=(split:number)=>({split,bottom:a.bottom,downCurve:a.downCurve,upCurve:a.upCurve})
  if(Math.abs(proposed-ordinary)<.008)return make(ordinary)
  const depth=Math.min(a.height,b.height)-a.bottom
  const bottom=a.bottom+Math.max(0,Math.min(depth-2.71,.07*depth,.51))
  const bend=lerp(.74,.35,smooth(.01,.073,Math.abs(ordinary-proposed)))
  const downCurve=proposed<a.split?bend*a.downCurve:a.downCurve
  const upCurve=proposed>a.split?bend*a.upCurve:a.upCurve
  const split=divideRun({...a,bottom,downCurve,upCurve},b,proposed)
  if(Math.abs(proposed-split)>=Math.abs(proposed-ordinary)-.004)return make(ordinary)
  // Use only as much of the available margin as the actual split needs.
  const floor=(y:number,run:number,q:number)=>y+RISE_MARGIN-.68*(run-RUN_MARGIN)/(1+q*q)
  const needed=Math.max(a.bottom,floor(a.height,a.dx*split,downCurve),floor(b.height,a.dx*(1-split),upCurve))
  if(needed>bottom+1e-7)return make(ordinary)
  return {split,bottom:needed,downCurve,upCurve}
}

export function terrain(c:Chart,smoothing=0):Plan {
  const shape=dynamics(c)
  const phrasing=phraseShape(c)
  const {route,source,regularGrid,reasons}=schedule(c,smoothing,shape,phrasing)
  const guards:Adjustment[]=[]
  const guard=(time:number,parameter:Adjustment['parameter'],requested:number,applied:number)=>{
    if(time>=0&&time<c.duration&&Math.abs(applied-requested)>1e-7){
      guards.push({time,parameter,requested,applied})
    }
    return applied
  }
  const tide=new Tide(c,shape)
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
    const mid=start+.5*span
    const drive=tide.drive(mid)
    const push=shape.weight(mid),run=shape.rush(mid),voice=shape.voice(mid)
    const turn=shape.line(mid)-shape.line(start)
    const peak=source.get(start)==='lift',ramp=source.get(end)==='lift'
    const rush=.64*push+.36*run
    let pace=(8.42+1.77*passage.energy+.66*passage.sparkle+1.18*e+.54*bass+
      .91*lead+.61*rise+1.87*rush+(peak?1.8:0))*speed
    pace=lerp(pace*(1+.47*drive),10.48,soften)
    const prev=peaks[peaks.length-1]
    if(prev){
      const lastPace=prev.dx/(prev.end-prev.start)
      const change=lerp(3.9,1.6,soften)
      pace=guard(start,'pace',pace,clamp(pace,lastPace-change,lastPace+change))
    }
    const dx=guard(start,'width',pace*span,clamp(pace*span,27,64+22*drive))
    // Separate the two sides. Bass on the front draws out the descent.
    // A rising line or a marked release compresses the windward ramp.
    const roll=shape.weight(start+.28*span)-shape.weight(start+.79*span)
    const bias=.52+.074*roll+.062*shape.line(start)+.043*voice
    const margin=Math.max(11.62/dx,.39)
    const landing=prev?.source==='lift'
    const detail=phrasing?.expression(start)
    const echo=!ramp&&!peak&&!landing&&start>=0&&start<c.duration?phrasing?.reprise(peaks,start):undefined
    const bend=detail?.melody??0
    const pull=detail?.current??.45
    const expressive=detail&&!ramp&&!peak&&!landing&&start>=0&&start<c.duration
    const weight=expressive?detail.low:0,glide=expressive?detail.glide:0
    const staccato=expressive?detail.attacks:0,takeover=expressive?detail.handoff:0
    // A held voice extends the ascent. A low entrance loads the descent.
    // Avoid moving a protected liftoff ramp and either side of its landing.
    const target=bias+.028*(pull-.45)-.035*bend+.037*weight-.051*glide
    const ratio=echo?lerp(target,echo.source.split,.77*echo.weight):target
    const split=lerp(clamp(ramp?.585:landing?.58:ratio,margin,1-margin),.5,soften)
    let downCurve=landing?0:(1-soften)*clamp(.24*voice-.19*turn+.14*run+.12*weight-.14*glide+.15*takeover,-.39,.39)
    let upCurve=(1-soften)*(ramp?-.26:clamp(.29*turn-.24*roll-.15*push-.13*glide+.10*staccato,-.39,.39))
    if(echo){
      downCurve=lerp(downCurve,echo.source.downCurve,.76*echo.weight*(1-soften))
      upCurve=lerp(upCurve,echo.source.upCurve,.76*echo.weight*(1-soften))
    }
    let height=lerp((2.72+2.56*e+1.63*bass+.47*top+emphasis+.68*rise+
      .41*tension+.97*lead-.18*resolve+1.19*drive+1.31*push+.47*run+
      (peak?1.67:0))*clamp(dx/39,.8,1.13),5.24,soften)
    if(detail&&!peak&&!landing){
      height+=(1-soften)*(.92*(pull-.45)-.65*detail.hush+.26*bend+.87*weight+.50*takeover-.24*glide)
      if(echo)height=lerp(height,echo.source.height+1.75*echo.contrast,.64*echo.weight*(1-soften))
    }
    const bottom=lerp(.46*(1-e)+.61*turn-.55*push-.57*lead-.37*weight+.12*glide-(ramp?.78:0),.13,soften)
    peaks.push({start,end,dx,split,height,bottom,downCurve,upCurve,...(echo?{echo:echo.source.start}:{}),source:source.get(start)??'spacing'})
  }
  // Phase warp v=u+q*u*(1-u) has (dv/du)^2=1+q²-4q(v-.5).
  // sin²(pi*v) <= 1-4(v-.5)², so |sin(pi*v)*dv/du| <= 1+q².
  // Budget against the shortest moving run and tallest moving rise.
  const limit=(run:number,q:number)=>.68*(run-RUN_MARGIN)/(1+q*q)-RISE_MARGIN
  for(let i=0;i<peaks.length;i++){
    const a=peaks[i],b=peaks[Math.max(0,i-1)]
    // Give the deck following a high flight time to meet the board.
    // On a very short, fast swell, speed down the face can otherwise
    // outrun a descending rider even when the spatial slope is safe.
    const landing=b.source==='lift'?a.bottom+5.23*(a.end-a.start)*a.split:Infinity
    const maxY=Math.min(landing,a.bottom+limit(a.dx*a.split,a.downCurve),
      b.bottom+limit(b.dx*(1-b.split),b.upCurve))
    const minY=Math.max(a.bottom,b.bottom)+2.71
    a.height=guard(a.start,'slope',a.height,clamp(a.height,Math.min(minY,maxY),maxY))
    if(i>0){
      const step=lerp(3.9,1.78,soften)
      const lower=Math.min(maxY,Math.max(minY,b.height-step))
      a.height=guard(a.start,'heightChange',a.height,
        clamp(a.height,lower,Math.max(lower,Math.min(maxY,b.height+step))))
    }
  }
  return {peaks,smoothing,regularGrid,guards,...(reasons?{decisions:reasons}:{})}
}
