/** Translation from listening evidence to a constrained course. The
 * original analysis, individual hit times and scoring logic stay fixed.
 * Values are recomputable from the loaded chart. No identities or random
 * variations participate in deciding a competitive opportunity. */
import type { Chart } from './analysis.ts'
import type { MusicalEvent, Story } from './music/events.ts'
import type { Offer } from './decisions.ts'
import type { Swell } from './terrain.ts'
import { clamp, lerp, smooth } from './math.ts'
import { local, portion } from './music/changes.ts'
import { blur, indexAt } from './music/curves.ts'
import { lockAt } from './music/timing.ts'

export function priority(e:MusicalEvent){
  // No new action from a semantic estimate without an observed attack.
  if((e.source==='handovers'||e.source==='parts')&&e.attack<.26)return 0
  const punch=.41*e.attack+.27*e.timing+.32*e.contrast
  const exact=1-smooth(.065,.35,e.uncertainty)
  const merit=e.reliability*(.36+.64*e.salience)*(.55+.45*exact)
  if(e.launch)return 3.12
  switch(e.type){
    case 'turn':return 0 // Carry the harmonic turn in light and contour.
    case 'break':return .72*merit
    case 'arrival':return 1.08*merit+.43*punch
    case 'release':return .77*merit+.39*punch
    case 'phrase':return e.source==='cycles'?1.21*merit+.48*punch:.72*merit+.38*punch
    case 'texture':return .96*merit+.29*punch
    case 'return':return e.reliability>=.58?1.18*merit+.33*punch:0
    case 'sustain':return .87*merit+.54*punch
    case 'bass':return .97*merit+.55*punch
    case 'attack':return e.basis==='tick'?.45*merit:(.65+.55*punch)*merit
  }
}

/** Reinforce a precise existing position within the event's support.
 * Never average timestamps. An attack between beats can stand on its own.
 * We keep the strongest corroboration rather than multiplying the reward
 * for duplicate measurements of one entrance. */
export function offers(c:Chart,times:Map<number,number>,bids:Map<number,Offer>){
  const story:Story|undefined=c.listening?.story
  const score=new Map<number,{weight:number;event:MusicalEvent}>()
  if(!story)return score
  const ordered=[...times.keys()].sort((a,b)=>a-b)
  let ptr=0
  for(const event of story.events){
    const t=event.peak
    if(t<0||t>=c.duration||event.launch)continue
    const worth=priority(event)
    if(worth<.37)continue
    const radius=clamp(.05+.60*event.uncertainty,.057,.18)
    while(ptr<ordered.length&&ordered[ptr]<t-.19)ptr++
    let at=t,bonus=0
    for(let j=ptr;j<ordered.length&&ordered[j]<=t+radius;j++){
      const delta=Math.abs(ordered[j]-t)
      if(delta>radius)continue
      const val=Math.min(1.4,times.get(ordered[j])!)+.35-.93*delta/radius
      if(val>bonus){bonus=val;at=ordered[j]}
    }
    const base=times.get(at)
    if(base===undefined&&(event.source==='handovers'||event.source==='parts'))continue
    const value=base!==undefined?base+worth*(base>1?.87:.60):worth*.88
    if(base!==undefined||worth>.67&&event.type!=='phrase'&&event.type!=='break'){
      bids.set(event.id,{time:at,weight:value,event})
      if(value>(score.get(at)?.weight??0))score.set(at,{weight:value,event})
    }
  }
  return score
}

export function phraseShape(c:Chart){
  const story:Story|undefined=c.listening?.story
  if(!story)return
  const {changes:d}=story
  const links=story.links.filter(x=>x.support>=.58)
  const times=Float32Array.from(links,l=>l.start)
  const score=story.performance
  // Contrast a phrase against its neighbors. A sustained part throughout
  // a song should not lengthen every single wave.
  const baseline=score?blur(score.flight.map((v,i)=>.62*v+.29*score.solo[i]-.41*score.accents[i]),49):null
  const spread=score?new Float32Array(Math.ceil(c.duration*25)):null
  if(spread){
    // Favor a route with room to release on a real sound. Keep the
    // impact at its source time. This estimate carries no points.
    for(const e of story.events){
      if(e.type!=='attack'&&e.type!=='bass'&&e.type!=='arrival'&&e.type!=='sustain')continue
      if(e.type==='attack'&&e.basis==='tick'||e.reliability<.51||e.attack<.13||e.uncertainty>.18)continue
      const value=clamp(.24*e.attack+.45*e.reliability+.31*e.salience)
      const k=e.peak*25
      for(let j=Math.max(0,Math.floor(k-7));j<Math.min(spread.length,k+8);j++)
        spread[j]=Math.max(spread[j],value*(1-smooth(.8,7.5,Math.abs(j-k))))
    }
  }
  function valley(start:number,span:number){
    if(!spread)return 0
    // Prefer a supported beat near the middle of the playable span.
    // Flying ahead of the low point is normal. Leave leeway to divide
    // the two faces differently before verifying the actual contact.
    const t=start+span*.48,beat=genuineBeat(c,t)
    if(!beat)return .21*local(spread,t,25)
    const room=1-smooth(.019,.098,Math.abs(beat.time-t)/span)
    const accent=local(spread,beat.time,25)
    return (.30*room-.13)+.27*room*accent
  }
  function echo(t:number){
    const i=links.length?indexAt(times,t+.10):-1
    let strongest=0,target=-1,stretch=1
    for(let j=i;j>=0&&j>=i-5;j--){
      const l=links[j]
      if(t<l.start-.11||t>l.start+(l.end-l.start)*l.aligned)continue
      const support=l.support*l.similarity
      if(support>strongest){
        strongest=support
        stretch=l.stretch
        target=l.prior+Math.max(0,t-l.start)/l.stretch
      }
    }
    return {strength:strongest,target,stretch}
  }
  function expression(t:number){
    const a=t+.12,b=t+1.88
    const line=portion(d.line,a,b),density=portion(d.density,a,b)
    const hush=portion(d.quiet,a,b),bass=portion(d.current,a,b)
    const melody=line*(1-smooth(.08,.38,density))
    const intensity=portion(d.drive,a,b)
    const low=score?portion(score.low,a,b):0
    const glide=score?portion(score.flight,a,b):0
    const attacks=score?portion(score.accents,a,b):0
    const solo=score?portion(score.solo,a,b):0
    const handoff=score?local(score.change,t):0
    const gesture=.62*glide+.29*solo-.41*attacks-(baseline?local(baseline,t+1):0)
    return {length:clamp(.42*melody+.61*hush-.47*Math.max(0,density-.34)+gesture,-.48,1.08),
      variety:clamp(.56*local(d.novelty,t)+.44*local(d.rhythm,t)+.25*handoff),
      current:bass,melody,intensity,hush,low,glide,attacks,handoff,solo}
  }
  function aim(t:number){
    const x=expression(t),link=echo(t)
    const length=link.target>=0?lerp(x.length,expression(link.target).length,link.strength*.64):x.length
    return {length,variety:x.variety,repeat:link.strength}
  }
  // Recover the related proportions of a previous face when it is safe.
  // Never transplant a launch, its landing or a scoring window.
  function reprise(peaks:Swell[],t:number){
    const {target,strength}=echo(t)
    if(target<0||!peaks.length||strength<.42)return
    let a=0,b=peaks.length-1
    while(a+1<b){
      const m=(a+b)>>1
      if(peaks[m].start<target)a=m
      else b=m
    }
    const i=Math.abs(peaks[a].start-target)<Math.abs(peaks[b].start-target)?a:b
    const source=peaks[i]
    if(source.start<0||source.source==='lift'||peaks[i+1]?.source==='lift'||peaks[i-1]?.source==='lift')return
    const align=1-smooth(.31,1.66,Math.abs(source.start-target))
    if(align>.06)return {source,weight:strength*align,contrast:local(d.drive,t)-local(d.drive,source.start)}
  }
  // A return is an interval relationship, not an instruction to copy an
  // arbitrary peak. Compare a provisional path only with earlier ordinary
  // swells, and never let this pass invent a timestamp.
  function repriseAim(t:number,reference:number[],protectedTimes:Set<number>){
    const {target,strength,stretch}=echo(t)
    if(!story?.performance||target<0||strength<.42||reference.length<3)return
    let a=0,b=reference.length-1
    while(a+1<b){
      const m=(a+b)>>1
      if(reference[m]<target)a=m
      else b=m
    }
    const i=target-reference[a]<=reference[b]-target?a:b
    const base=reference[i],later=reference[i+1]
    if(later==null||later>t||protectedTimes.has(base)||protectedTimes.has(later)||protectedTimes.has(reference[i-1]))return
    const span=(later-base)*stretch
    const distance=Math.abs(base-target)
    const weight=strength*(1-smooth(.12,.83,distance))
    if(weight>=.16)return {span,weight,phase:(target-base)*stretch}
  }
  return {aim,expression,reprise,repriseAim,valley,usesScore:!!score,returns:links.length>0}
}

/** Measured support at an existing target. Ordered evidence is retained on
 * its original timebase and is never used to detune the scoring clock. */
export function releaseAccent(c:Chart,t:number){
  const events=c.listening?.story?.events
  if(!events?.length)return 0
  let i=0,hi=events.length
  while(i<hi){
    const j=(i+hi)>>>1
    if(events[j].peak<t-.115)i=j+1
    else hi=j
  }
  let best=0
  for(;i<events.length&&events[i].peak<=t+.115;i++){
    const e=events[i]
    if(e.source!=='transients'&&e.type!=='bass'&&e.type!=='arrival'||e.basis==='tick')continue
    const weight=e.reliability*clamp(.24+.43*e.attack+.33*e.salience)
    best=Math.max(best,weight*(1-smooth(.015,.115,Math.abs(e.peak-t))))
  }
  return best
}

export function genuineBeat(c:Chart,t:number){
  const i=indexAt(c.beats,t)
  const j=t-c.beats[i]<c.beats[i+1]-t?i:i+1
  const beat=c.tempo[j]
  if(!beat||beat.time<0||beat.time>=c.duration||t<0||t>=c.duration)return null
  const period=Math.max(.01,c.beats[i+1]-c.beats[i])
  return Math.abs(t-beat.time)<=period*.501&&lockAt(c,t)>=.86&&lockAt(c,beat.time)>=.86&&beat.confidence>.15?beat:null
}
