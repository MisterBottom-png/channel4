import { lockAt, type Timing } from './timing.ts'
import { anchorCycles, type Cycle } from './cycles.ts'
import type { ContextPrediction } from './form-context.ts'
import type { recurrence } from './recurrence.ts'
import type { Rest } from './entrances.ts'
import { local, portion, type Changes } from './changes.ts'
import { harmonicChanges } from './infill.ts'
import { clamp, lerp } from '../math.ts'
import { average, HZ, indexAt, mean, peak, percentile } from './curves.ts'
import { atStrip, difference, STRIP, type Context, type Summary } from './context.ts'
import { form, type Form } from './form.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Measures } from './measure.ts'

export interface Passage {
  start:number
  end:number
  label:string
  energy:number
  bass:number
  sparkle:number
  launch:boolean
  novelty:number
}

export interface ArrangementEvidence {
  proposal?:ContextPrediction
  recurrence?:ReturnType<typeof recurrence>
  changes?:Changes
  cycles?:Cycle[]
  rests?:Rest[]
}

export interface Phrase {
  start:number
  end:number
  section:number
  cadence:number
  contour:number
  harmonicConfidence?:number
}

export interface Cue {
  time:number
  prepare:number
  strength:number
  kind:'arrival'|'release'
}

interface Boundary {
  start:number
  novelty:number
  boost:number
  fall:number
  rank:number
}

function nearDownbeat(m:Measures,t:number) {
  const b=indexAt(m.downbeats,t)
  const before=m.bars[b],after=m.bars[b+1]
  if(!before)return 0
  const closest=after&&after.start-t<t-before.start?after:before
  return Math.exp(-((closest.start-t)**2)/.025)*(.36+.64*closest.meter.confidence)
}

function refine(t:number,f:Features,c:Context,p:Pulse,m:Measures) {
  // Coarse novelty can lead or follow the actual attack. Let nearby downbeats,
  // other pulse times and off-grid transients compete, even in a free passage.
  let first=t,best=-Infinity
  function evaluate(at:number,locked:number) {
    if(at<=0||at>=f.duration||Math.abs(t-at)>.92)return
    const boost=atStrip(c.boost,at),cadence=atStrip(c.cadence,at)
    const rating=.41*atStrip(c.novelty,at)+.17*cadence+.18*boost+
      .21*nearDownbeat(m,at)+.13*locked+.092*peak(f.onset,at,.026,.037)-.25*Math.abs(t-at)
    if(rating>best){best=rating;first=at}
  }
  for(let i=indexAt(p.beats,t-1);i<p.tempo.length&&p.beats[i]<=t+1;i++)evaluate(p.beats[i],p.tempo[i].confidence)
  for(let i=indexAt(m.downbeats,t-1);i<m.downbeats.length&&m.downbeats[i]<t+1;i++)evaluate(m.downbeats[i],.8)
  for(let k=-15;k<=15;k++)evaluate(t+.02*k,0)
  return first
}

function widePeak(data:Float32Array,i:number) {
  let top=0
  for(let j=Math.max(0,i-3);j<=Math.min(data.length-1,i+3);j++)top=Math.max(top,data[j])
  return top
}

function changes(f:Features,c:Context,p:Pulse,m:Measures,pattern:Form) {
  const {novelty}=c
  const median=percentile(novelty,.5),upper=percentile(novelty,.86)
  const threshold=Math.max(.157,median+(upper-median)*.72)
  const peaks:Boundary[]=[]
  for(let i=1;i<novelty.length-1;i++){
    const t=i*STRIP
    const v=novelty[i]
    if(t<1.84||f.duration-t<2.33||v<threshold||v<widePeak(novelty,i))continue
    let base=0,n=0
    for(let j=Math.max(0,i-18);j<Math.min(novelty.length,i+19);j++){
      if(Math.abs(j-i)>6){base+=novelty[j];n++}
    }
    const prominence=v-base/Math.max(1,n)
    if(prominence<Math.max(.052,.085*v))continue
    let start=refine(t,f,c,p,m)
    // The strongest contrast may be a fill just before a repeated entry.
    // Only align it to a familiar accent if the new position still has
    // independent acoustic evidence of its own.
    let support=0
    for(const entry of pattern.accents){
      const offset=Math.abs(start-entry.time)
      if(entry.level<=.17||entry.time<1.84||offset>Math.min(1.95,entry.span*1.14))continue
      const strength=atStrip(c.novelty,entry.time)
      const attack=peak(f.onset,entry.time)
      const reentry=pattern.similarity(entry.time)
      const ratio=strength/Math.max(.15,v)
      const confidence=pattern.reliability*(.61+.24*entry.level+.16*reentry)
      if(ratio<.56||confidence<.41||attack<.21&&ratio<.86)continue
      if(offset>.22&&peak(f.onset,start)>.9&&attack<.47&&ratio<1)continue
      if(confidence+.47*ratio<.69+offset*.106)continue
      start=entry.time
      support=confidence
      break
    }
    const boost=widePeak(c.boost,i)
    const fall=widePeak(c.resolution,i)
    const rank=.45*v+.77*prominence+.19*(boost+fall)+.10*nearDownbeat(m,start)+.19*support+.077*pattern.similarity(start)
    peaks.push({start,novelty:c.strength[i],boost,fall,rank})
  }
  // A new layer over an unchanged groove can be quieter than a fill.
  // Only restore such a boundary if several cycles support the change.
  if(pattern.reliability>.66)for(const e of pattern.accents){
    const t=e.time
    if(e.level<.22||t<2.24||f.duration-t<3.12||peaks.some(x=>Math.abs(t-x.start)<2.06))continue
    const index=Math.round(t/STRIP)
    const v=atStrip(novelty,t)
    const broad=difference(c.summary(t-6,t),c.summary(t,t+6))
    const boost=widePeak(c.boost,index),fall=widePeak(c.resolution,index)
    if(v<threshold*.74||broad<.56*v||Math.max(boost,fall)<.14)continue
    peaks.push({start:t,novelty:atStrip(c.strength,t),boost,fall,
      rank:.51*v+.18*pattern.reliability+.15*pattern.similarity(t)})
  }
  // Suppress duplicates across scales. Keep weak, steady passages intact.
  const sorted=peaks.sort((a,b)=>b.rank-a.rank)
  const accepted:Boundary[]=[{start:0,novelty:0,boost:0,fall:0,rank:0}]
  const occupied=new Set<number>()
  const radius=5.28
  for(const entry of sorted){
    if(entry.start<1.9||entry.start<3.12&&entry.novelty<.78||f.duration-entry.start<2.33)continue
    const index=Math.round(entry.start/STRIP)
    if(occupied.has(index))continue
    accepted.push(entry)
    for(let i=-Math.floor(radius/STRIP);i<=Math.floor(radius/STRIP);i++)occupied.add(index+i)
  }
  return accepted.sort((a,b)=>a.start-b.start)
}

/** Recurrent timbres and harmonic shapes share a letter. Compare both the
 * long-term mean and the evolution within each segment, allowing small shifts. */
function labelPassages(sections:Passage[],c:Context){
  const prototypes:{center:Summary;path:Summary[];label:string}[]=[]
  function name(index:number):string {
    const n=index+1
    return (n>26?name(Math.floor((n-1)/26)-1):'')+String.fromCharCode(65+(index%26))
  }
  for(const s of sections){
    const center=c.summary(s.start,s.end)
    const path=Array.from({length:7},(_,i)=>c.summary(lerp(s.start,s.end,i/7),lerp(s.start,s.end,(i+1)/7)))
    let best=.385
    for(const entry of prototypes){
      const base=difference(center,entry.center)
      if(base>best*1.35)continue
      const shape=mean(path.map((x,i)=>{
        let d=difference(x,entry.path[i])
        if(i>0)d=Math.min(d,.045+difference(x,entry.path[i-1]))
        if(i+1<path.length)d=Math.min(d,.045+difference(x,entry.path[i+1]))
        return d
      }))
      const cost=.71*base+.29*shape
      if(cost<best){best=cost;s.label=entry.label}
    }
    if(!s.label){
      s.label=name(prototypes.length)
      prototypes.push({center,path,label:s.label})
    }
  }
}

function phrasesFor(section:Passage,idx:number,f:Features,c:Context,p:Pulse,m:Measures,pattern:Form,harmonic:Map<number,number>,cycle?:Map<number,number>) {
  const {start,end}=section
  const candidates:{time:number;weight:number}[]=[{time:start,weight:0}]
  function add(t:number,bonus:number) {
    if(t-start<2.31||end-t<2.31)return
    const cadence=atStrip(c.cadence,t)
    const change=atStrip(c.strength,t)
    const articulation=atStrip(c.harmonicChange,t)
    const weight=.52*change+.48*cadence+.26*articulation+.27*nearDownbeat(m,t)+.25*pattern.similarity(t)+bonus+.52*(harmonic.get(t)??0)+.72*(cycle?.get(t)??0)
    if(weight>.14)candidates.push({time:t,weight})
  }
  for(let i=indexAt(p.beats,start);i<p.tempo.length&&p.beats[i]<end;i++){
    add(p.beats[i],.095*p.tempo[i].confidence)
  }
  for(let i=indexAt(m.downbeats,start);i<m.downbeats.length&&m.downbeats[i]<end;i++)add(m.downbeats[i],.16)
  for(const entry of pattern.accents)add(entry.time,.13+.38*pattern.reliability)
  for(let k=Math.ceil(start/STRIP);k<end/STRIP;k++){
    if(c.cadence[k]>.24&&c.cadence[k]>=widePeak(c.cadence,k))add(k*STRIP,.06)
  }
  candidates.sort((a,b)=>a.time-b.time)
  candidates.push({time:end,weight:0})
  const count=candidates.length
  const cost=new Float64Array(count)
  const back=new Uint32Array(count)
  for(let i=1;i<count;i++){
    const {time,weight}=candidates[i]
    let best=-Infinity,previous=0
    // A phrase is a plausible span bounded by meaningful events, not a
    // fixed count of measures. Gaps without a cadence are allowed to persist.
    for(let j=i-1;j>=0;j--){
      const length=time-candidates[j].time
      if(length<2.3&&j>0)continue
      const short=Math.max(0,(5.1-length)/2.8)
      const long=Math.max(0,(length-11.2)/7)
      const score=cost[j]+weight-.56*short*short-.64*long*long-(j>0?.55:0)
      if(score>best){best=score;previous=j}
      if(length>17.5)break
    }
    cost[i]=best;back[i]=previous
  }
  const phrases:Phrase[]=[]
  for(let i=count-1;i>0;i=back[i]){
    const a=candidates[back[i]].time,b=candidates[i].time
    phrases.push({section:idx,start:a,end:b,harmonicConfidence:harmonic.get(a),cadence:atStrip(c.cadence,b),contour:average(f.contour,a,b)})
  }
  return phrases.reverse()
}

/** A phrase can repeat over the same backing, and a loud note can decay for
 * several seconds. Compare the sustained context to the short-lived change
 * before promoting any local novelty maximum to a new section. */
function arrangement(f:Features,c:Context,p:Pulse,m:Measures,pattern:Form,timing?:Timing){
  const local=changes(f,c,p,m,pattern)
  const detail:Cue[]=[]
  const borders=[local[0]]
  function cue(t:number,kind:Cue['kind'],strength:number) {
    if(t<.5||t>=f.duration)return
    const j=indexAt(p.beats,t)
    const b=indexAt(m.downbeats,t)
    const span=m.bars[b]?m.bars[b].end-m.bars[b].start:0
    const bars=clamp(span*1.38||t-p.beats[Math.max(0,j-5)],1.86,3.98)
    const breath=clamp(t-p.beats[Math.max(0,j-4)],1.86,3.98)
    const window=timing?lerp(breath,bars,lockAt(timing,t)):bars
    detail.push({time:t,prepare:Math.max(0,t-window),strength:clamp(strength),kind})
  }
  for(let i=1;i<local.length;i++){
    const entry=local[i]
    let t=entry.start
    const prev=local[i-1].start
    const next=local[i+1]?.start??f.duration
    const radius=clamp((t-prev)*1.13,7.36,8.52)
    const short=atStrip(c.novelty,t)
    const across=(at:number,r:number)=>difference(c.summary(at-r,at),c.summary(at,at+r))
    const broad=across(t,radius)
    const left=c.summary(t-radius,t),right=c.summary(t,t+radius)
    const dynamicStep=Math.abs(Math.log((left[0]+.015)/(right[0]+.015)))
    const sustainedPitch=Math.abs(c.summary(t-radius*.69,t)[9]-c.summary(t,t+radius*.69)[9])
    const sustained=dynamicStep>.39||sustainedPitch>.19&&entry.novelty>.83
    const cycle=pattern.accents.find(x=>Math.abs(x.time-t)<.1)
    const repeated=cycle&&cycle.level>.19?pattern.reliability:0
    const persistent=broad/Math.max(.16,short)+.13*repeated+.093*pattern.similarity(t)
    const transient=!sustained&&persistent<.72&&broad<.84
    // A held final chord starts at its attack, not the midpoint of the fade.
    if(f.duration-t<7.7&&entry.fall>entry.boost&&peak(f.onset,t,.024,.11)<.32){
      for(let j=indexAt(p.beats,t);j>=0&&p.beats[j]>t-1.94;j--){
        const at=p.beats[j]
        if(peak(f.onset,at,.049,.072)>.54&&peak(f.onset,at+.9,.64,.73)<.31&&
           average(f.energy,at+.83,at+1.6)<.7*average(f.energy,at,at+.38)){
          t=at
          break
        }
      }
    }
    // A recurring head may hand off to another instrument after a rest.
    // Infer its cycle from successive entrances rather than counting bars.
    if(i>=3&&entry.boost<.18){
      const last=prev-local[i-2].start,earlier=local[i-2].start-local[i-3].start
      if(Math.abs(last-earlier)<.093*last){
        const expected=prev+(last+earlier)/2
        for(const bar of m.bars){
          if(Math.abs(bar.start-expected)>.29||Math.abs(t-bar.start)>.32*last||bar.start>next-2.7)continue
          if(across(bar.start,radius)>.88*broad&&atStrip(c.novelty,bar.start)>.63*short&&
             peak(f.onset,bar.start)>.45){
            t=bar.start
            break
          }
        }
      }
    }
    const idx=indexAt(p.beats,t+.045)
    const gapTime=p.beats[idx+1]-p.beats[idx]
    const period=timing?lerp(clamp(gapTime,.31,1.08),gapTime,lockAt(timing,t)):gapTime
    const before=average(f.energy,t-1.7*period,t-period)
    const gap=average(f.energy,t-.93*period,t-.04)
    const after=average(f.energy,t,t+.84*period)
    const rebound=after-gap
    const opening=atStrip(c.boost,t)
    const relief=atStrip(c.resolution,t)
    const arrival=Math.max(opening,.71*entry.boost)
    const fall=Math.max(relief,.72*entry.fall)
    const rises=arrival>fall*.88||rebound>.2&&gap<.6*before&&peak(f.onset,t)>.51
    const accented=peak(f.onset,t)>.66
    const strength=clamp(Math.max(arrival,fall,rises?.53*rebound:0))
    if(!transient){
      borders.push({...entry,start:t})
      if(strength>.108||accented&&short>.32)cue(t,rises?'arrival':'release',Math.max(strength,.27*short))
      // Preserve a separate release if the backing cuts out for a pulse
      // before another part enters. It may be too close for its own crest.
      const was=average(f.bass,t-2.33*period,t-1.01*period)
      const muted=average(f.bass,t-.93*period,t-.08)
      if(rises&&was>.21&&muted<.24*was&&gap<before*.61&&rebound>.14){
        cue(p.beats[Math.max(0,idx-1)],'release',clamp(1.37*(before-gap)))
      }
    }else if(rises&&arrival>.23&&rebound>.058){
      cue(t,'arrival',strength)
    }else if(fall>.27){
      // A brief silence between phrases is local. Find the returning attack
      // even when a wider novelty window preferred the start of the rest.
      let best=.256,returnAt=0
      for(let j=idx+1;j<p.tempo.length&&p.beats[j]<Math.min(next-.8,t+3.55);j++){
        const at=p.beats[j]
        const power=atStrip(c.boost,at)
        const attack=peak(f.onset,at,.048,.075)
        if(power*(.48+.52*attack)>best){best=power*(.48+.52*attack);returnAt=at}
      }
      if(returnAt)cue(returnAt,'arrival',best)
    }
  }
  const cues=detail.sort((a,b)=>a.time-b.time)
  return {borders,cues}
}

/** Structure evidence is made of the actual musical landmarks. During
 * free playing, neither a nominal beat nor its dependent bars take part
 * in novelty refinement, grouping, cue discovery or phrase estimation. */
function landmarks(p:Pulse,m:Measures,timing:Timing,duration:number){
  const tempo=p.tempo.flatMap(point=>{
    const w=lockAt(timing,point.time)
    return w>.36?[{...point,confidence:point.confidence*w}]:[]
  })
  for(const a of timing.attacks){
    const w=1-lockAt(timing,a.time)
    if(w>.36)tempo.push({time:a.time,bpm:0,confidence:a.strength*w})
  }
  tempo.sort((a,b)=>a.time-b.time||b.confidence-a.confidence)
  const keep:Pulse['tempo']=[]
  for(const x of tempo){
    const last=keep.at(-1)
    if(!last||x.time-last.time>.117)keep.push(x)
    else if(x.confidence>last.confidence)keep[keep.length-1]=x
  }
  const last=keep.at(-1)?.time??duration
  const beats=Float32Array.from([...keep.map(t=>t.time),last+.54,last+1.08])
  const bars=m.bars.flatMap(b=>{
    const w=lockAt(timing,b.start)
    return w>=.55?[{...b,meter:{...b.meter,confidence:b.meter.confidence*w}}]:[]
  })
  return {p:{...p,beats,tempo:keep},m:{...m,bars,downbeats:Float32Array.from(bars,b=>b.start)}}
}
export function structure(f:Features,c:Context,p:Pulse,m:Measures,learned=false,timing?:Timing,evidence?:ArrangementEvidence) {
  if(timing&&timing.beatWeight.some(v=>v<.999)){
    const timeline=landmarks(p,m,timing,f.duration)
    p=timeline.p
    m=timeline.m
  }
  const pattern=form(f,c,m,evidence?.recurrence)
  const {borders,cues}=arrangement(f,c,p,m,pattern,timing)
  const dynamics=evidence?.changes
  // A true gap has support in raw RMS, not just a valley in a smoothed
  // energy curve. Recover the first sounding sample interval and keep
  // its original time, even when a short fill preceded the interruption.
  const reentries=new Set<number>()
  if(dynamics)for(const rest of evidence?.rests??[]){
    if(rest.reason!=='silence'||rest.start<1.46||rest.end<4.4||rest.end>f.duration-5.3)continue
    let at=Math.round(rest.end*HZ)
    while(at<f.onset.length-1&&at/HZ<rest.end+.48&&f.loudness[at]<.04)at++
    const t=at/HZ
    const weight=average(f.energy,t+.3,t+2.25),low=average(f.bass,t+.3,t+2.25)
    const impact=peak(f.onset,t,.024,.088)
    const ongoing=portion(dynamics.density,t+.31,t+2.4)
    if(weight<.28||low<.18||impact<.29||ongoing<.048||local(dynamics.recovery,rest.end)<.47)continue
    // A held tone alone is a recovery, not an instruction to jump.
    if(peak(f.onset,t+1.13,.77,.96)<.18)continue
    const prior=borders.find(b=>Math.abs(b.start-t)<2.33)
    if(prior&&prior.start<.1||borders.some(b=>b!==prior&&Math.abs(t-b.start)<2.33))continue
    const change=clamp(.54*weight+.32*low+.27*impact)
    const entry=prior??{start:t,novelty:0,boost:0,fall:0,rank:0}
    if(!prior)borders.push(entry)
    const old=entry.start
    entry.start=t
    entry.boost=Math.max(entry.boost,change)
    entry.novelty=Math.max(entry.novelty,.72)
    entry.rank=Math.max(entry.rank,change)
    const arrival=cues.find(x=>x.kind==='arrival'&&Math.abs(x.time-old)<.16)
    const cue={time:t,kind:'arrival' as const,strength:change,prepare:Math.max(0,t-3.5)}
    if(arrival)Object.assign(arrival,cue)
    else cues.push(cue)
    reentries.add(t)
  }
  borders.sort((a,b)=>a.start-b.start)
  cues.sort((a,b)=>a.time-b.time)
  const eligible:number[]=[]
  const sections:Passage[]=borders.map((entry,i)=>{
    const start=entry.start,end=borders[i+1]?.start??f.duration
    const energy=average(f.energy,start,end),bass=average(f.bass,start,end),sparkle=average(f.sparkle,start,end)
    const power=average(f.energy,start,start+1.57)-average(f.energy,start-2.28,start-.16)
    const punch=average(f.bass,start,start+1.57)-average(f.bass,start-2.28,start-.16)
    const launch=i>0&&start>4.38&&f.duration-start>5.28&&
      entry.boost>.28&&energy>.34&&(.67*power+.33*punch>.078||punch>.22)&&
      (entry.novelty>.55||entry.boost>.53)
    const sustained=average(f.energy,start+.48,start+2.22)>.14
    const support=!dynamics||sustained&&local(dynamics.gain,start)<.52&&
      (local(dynamics.arrival,start)>.18||local(dynamics.texture,start)>.36)
    if((launch&&support)||reentries.has(start))eligible.push(i)
    return {start,end,energy,bass,sparkle,launch:false,novelty:entry.novelty,label:''}
  })
  const priority=(i:number)=>borders[i].boost+.19*borders[i].rank
  const lifts:number[]=[]
  for(const i of eligible.sort((a,b)=>priority(b)-priority(a))){
    if(lifts.every(t=>Math.abs(t-sections[i].start)>13.25)){
      sections[i].launch=true
      lifts.push(sections[i].start)
    }
  }
  labelPassages(sections,c)
  // Returning harmony can clarify an internal phrase. Keep these cues
  // separate from launches, changes in instrumentation and releases.
  const proposals=learned ? harmonicChanges(f,m,sections,evidence?.proposal) : []
  const harmonic=new Map(proposals.map(q=>[q.time,q.probability]))
  if(evidence?.cycles)anchorCycles(evidence.cycles,m.bars,sections)
  const cycle=new Map<number,number>()
  for(const block of evidence?.cycles??[])if(block.support>.54)for(const e of block.entries){
    cycle.set(e.start,block.support*(.46+.54*e.support))
  }
  const phrases=sections.flatMap((s,i)=>phrasesFor(s,i,f,c,p,m,pattern,harmonic,cycle))
  const anticipation=new Float32Array(f.onset.length)
  const release=anticipation.map((_,i)=>atStrip(c.resolution,i/HZ))
  for(const cue of cues){
    const lo=Math.floor(cue.prepare*HZ),hi=Math.min(release.length-1,Math.round(cue.time*HZ))
    for(let k=lo;k<hi;k++){
      const ramp=clamp((k-lo)/(hi-lo))
      anticipation[k]=Math.max(anticipation[k],cue.strength*ramp*ramp*(3-2*ramp))
    }
    for(let k=hi;k<Math.min(release.length,hi+1.65*HZ);k++){
      release[k]=Math.max(release[k],cue.strength*Math.exp(-2.8*(k-hi)/HZ))
    }
  }
  return {sections,phrases,cues,tension:c.tension,release,anticipation}
}
