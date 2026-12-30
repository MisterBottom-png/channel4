import { uncertainReference, constrainProposal } from './contested.ts'
import { clamp, lerp } from '../math.ts'
import { mean, percentile, indexAt, peak } from './curves.ts'
import type { Evidence } from './beat-model.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import { repairLevels } from './excursion.ts'
import { compareClocks, levelChanges, type TimingDecision } from './level.ts'

const FPS=50
const sigmoid=(x:number)=>1/(1+Math.exp(-x))
const silence=-100
export interface Activation {
  time:number
  probability:number
}
function maxima(logits:Float32Array){
  const events:Activation[]=[]
  for(let i=0;i<logits.length;i++){
    const a=logits[i]
    if(!(a>0))continue
    let best=true
    for(let j=Math.max(0,i-3);j<=i+3&&j<logits.length;j++){
      if(logits[j]>a||j<i&&logits[j]===a){best=false;break}
    }
    if(best)events.push({time:i/FPS,probability:sigmoid(a)})
  }
  return events
}
/** Merge doubled peaks less than a plausible beat interval apart. Only
 * competing local maxima are removed. A gap is never filled on this path. */
function separate(events:Activation[]){
  const keep:Activation[]=[]
  for(const item of events){
    const prev=keep.at(-1)
    if(prev&&item.time-prev.time<.168){
      if(prev.probability<item.probability)keep[keep.length-1]=item
    }else keep.push(item)
  }
  return keep
}
export function localProbability(signal:Float32Array,t:number,r=3){
  let x=silence
  const i=Math.round(t*FPS)
  for(let j=Math.max(0,i-r);j<=i+r&&j<signal.length;j++)x=Math.max(x,signal[j])
  return sigmoid(x)
}
interface CycleEstimate {pulses:number,phase:number,score:number,support:number}
/** Meter-independent posterior evaluated on a proposed pulse grid.
 * Score both the predicted bar hits explained by a cycle and the expected
 * hits the model confirmed. This penalises systematic half/double-bar errors. */
export function barPosterior(levels:ArrayLike<number>,first=0,last=levels.length) {
  let total=0
  for(let i=first;i<last;i++)total+=levels[i]
  const candidates:CycleEstimate[]=[]
  for(let n=2;n<=12&&last-first>=n*2.35;n++){
    for(let phase=0;phase<n;phase++){
      let trueMass=0,count=0
      for(let j=first+(phase+n-first%n)%n;j<last;j+=n){trueMass+=levels[j];count++}
      const agreement=2*trueMass/(count+total+.00001)
      const contrast=trueMass/Math.max(1,count)-(total-trueMass)/Math.max(1,last-first-count)
      const score=agreement*clamp(contrast*1.52)*clamp(total/2.5)
      candidates.push({pulses:n,phase,score,support:trueMass})
    }
  }
  candidates.sort((a,b)=>b.score-a.score)
  return candidates
}

/** Decode the neural evidence alone. This is also the exact branch used
 * for the independent, audio-free, released-activation benchmark. */
export function decodeEvidence(e:Evidence) {
  const events=separate(maxima(e.beat))
  const times=Float32Array.from(events,x=>x.time)
  const levels=times.map(t=>localProbability(e.bar,t))
  const groups=barPosterior(levels)
  const cycle=groups[0]
  const unambiguous=cycle&&cycle.score>.65&&cycle.score-(groups[1]?.score||0)>.085
  const downbeats:number[]=[]
  let repairs=0
  for(let i=0;i<times.length;i++){
    const raw=levels[i]>.5
    let use=raw
    if(unambiguous&&cycle.score>.76){
      const on=(i-cycle.phase)%cycle.pulses===0
      // Only repair uncertain decisions between corroborating bars. A
      // confident off-grid boundary can be a genuine change of grouping.
      const prev=levels[i-cycle.pulses],next=levels[i+cycle.pulses]
      if(on&&prev>.65&&next>.65&&levels[i]>.15)use=true
      if(!on&&raw&&levels[i]<.61&&prev<.15&&next<.15)use=false
    }
    if(use!==raw)repairs++
    if(use)downbeats.push(times[i])
  }
  const spans=times.slice(1).map((t,i)=>t-times[i])
  const interval=percentile(spans,.5)
  const regularity=mean(spans.map((s,i)=>{
    const median=percentile(spans.slice(Math.max(0,i-5),i+6),.5)
    return clamp(1.43-Math.abs(Math.log(s/median))*4.7)
  }))
  const confidence=mean(events.map(e=>e.probability))
  const coverage=clamp(times.length*interval/(e.beat.length/FPS))
  const quality=regularity*confidence*Math.sqrt(coverage)
  return {times,downbeats:Float32Array.from(downbeats),levels,interval,regularity,coverage,
    confidence,quality,cycle:unambiguous?cycle:null,repairs}
}
export type Decoded=ReturnType<typeof decodeEvidence>

function nearest(times:Float32Array,t:number){
  const j=indexAt(times,t)
  return j+1<times.length&&Math.abs(t-times[j])>Math.abs(times[j+1]-t)?j+1:j
}
// Two adjacent half-length gaps with a regular surrounding guide are
// one extra note. An isolated half-step changes phase and must survive.
function insertedNote(b:Float32Array,i:number){
  if(i<4||i+4>=b.length)return false
  const p=(b[i-1]-b[i-4]+b[i+4]-b[i+1])/6
  return Math.abs((b[i]-b[i-1])/p-.5)<.09&&Math.abs((b[i+1]-b[i])/p-.5)<.09
}
/** A missing or extra acoustic tick can reverse the global even/odd
 * numbering without changing the played tempo. Match *durations* locally.
 * A guide that actually moves by half a pulse is a different case. */
function continuousDouble(grid:Float32Array,g:Decoded,e:Evidence){
  if(g.quality<.8||g.coverage<.8||g.times.length<24)return false
  let aligned=0,matched=0,mass=0,inside=0,first=0,last=0
  const b=g.times
  const near=(t:number)=>Math.abs(grid[nearest(grid,t)]-t)<=.079
  for(let i=0;i<b.length;i++){
    const t=b[i],j=nearest(grid,t)
    if(near(t)){
      aligned++
      mass+=localProbability(e.beat,grid[j])
    }
    if(!i)continue
    const lo=Math.max(0,j-5),hi=Math.min(grid.length-1,j+5)
    const gaps:number[]=[]
    for(let k=lo;k<hi;k++)gaps.push(grid[k+1]-grid[k])
    const q=(t-b[i-1])/(2*percentile(gaps,.5))
    if(i>3&&i<b.length-3&&Math.abs(q-Math.round(q))>.36){
      // An abrupt half-step in the *guide*, with regular periods either
      // side, is evidence against an interchangeable fine grid.
      const period=(b[i-1]-b[i-4]+b[i+3]-b[i])/6
      const u=(t-b[i-1])/period
      if(Math.abs(u-Math.round(u))>.38&&!insertedNote(b,i)&&!insertedNote(b,i-1))return false
    }
    if(Math.abs(Math.log(q))<.18){
      matched++
      if(i*2<b.length)first++
      else last++
      inside+=localProbability(e.beat,(b[i-1]+t)/2,2)
    }
  }
  return matched>.83*(b.length-1)&&Math.min(first,last)>.35*(b.length-1)&&
    aligned>.67*b.length&&mass>.74*aligned&&inside<.13*matched&&
    g.downbeats.filter(near).length>=.64*g.downbeats.length
}
/**
 * Are successive neural beats a sustained, lower-level selection from
 * the finer acoustic grid? Each interval must resolve independently.
 * A local fill, one missing beat or an off-beat echo cannot vote twice.
 * No assumed number of beats per bar. Preserve an odd grouping when a
 * slower clock would alternate between the two sides of the fine grid.
 */
export function subdivision(p:Pulse,guide:Decoded,e:Evidence) {
  const {times,downbeats,quality,coverage}=guide
  if(times.length<12||downbeats.length<3||quality<=.67||coverage<=.74)return 1
  const ratio=p.bpm*guide.interval/60
  const n=Math.round(ratio)
  if(n<2||n>4||Math.abs(Math.log(ratio/n))>=.12)return 1
  const grid=p.beats.subarray(0,p.tempo.length)
  if(grid.length<times.length)return 1
  let consecutive=0,supported=0,inner=0,strength=0,other=0,last=-1
  let early=0,late=0
  for(let i=0;i<times.length;i++){
    const t=times[i],j=nearest(grid,t)
    const span=p.beats[j+1]-p.beats[j]
    const close=Math.abs(t-grid[j])<=Math.min(.07,.25*span)
    if(close){
      strength+=localProbability(e.beat,grid[j])
      supported++
      if(i&&last>=0&&j-last===n){
        consecutive++
        if(i*2<times.length)early++
        else late++
        for(let k=last+1;k<j;k++){
          other+=localProbability(e.beat,grid[k])
          inner++
        }
      }
    }
    last=close?j:-1
  }
  const alternative=()=>n===2&&continuousDouble(grid,guide,e)?2:1
  // Require agreement over both halves and strong posterior contrast
  // between the proposed pulse and the notes inside each pulse.
  if(supported<.75*times.length||consecutive<.67*(times.length-1)
    ||Math.min(early,late)<.25*(times.length-1)||!inner)return alternative()
  if(strength/supported<.65||other/inner>.2)return alternative()
  // A neural downbeat alternating between two phases on a mixed rhythm
  // is evidence against subdivision, even when the strongest hits align.
  const bars=new Uint32Array(n)
  for(const t of downbeats){
    const j=nearest(grid,t),k=nearest(times,t)
    if(Math.abs(t-grid[j])<=.07&&Math.abs(t-times[k])<.001)bars[j%n]++
  }
  if(Math.max(...bars)<.75*downbeats.length)return alternative()
  return n
}

export function pulseFromTimes(times:number[],strengths:number[],duration:number):Pulse{
  const tempo=times.map((time,i)=>{
    const gaps:number[]=[]
    for(let j=Math.max(0,i-5);j<Math.min(times.length-1,i+5);j++)gaps.push(times[j+1]-times[j])
    const m=percentile(gaps,.5)
    const rate=mean(gaps.filter(d=>d>.62*m&&d<1.46*m))||m
    return {time,bpm:clamp(60/rate,28,276),confidence:strengths[i]}
  })
  const value=percentile(tempo.filter(e=>e.confidence>.19).map(e=>e.bpm),.5)||120
  const bpm=Math.abs(value-Math.round(value))<.32?Math.round(value):Math.round(value*10)/10
  const step=60/tempo.at(-1)!.bpm
  const stop=duration+18*step
  while(times.at(-1)!<stop)times.push(times.at(-1)!+step)
  return {beats:Float32Array.from(times),tempo,bpm,pulseConfidence:mean(strengths)}
}
/** A volatile guide cannot provide a tempo path. It can still expose
 * a reliable choice of *level*. Fit a single path through acoustic ticks,
 * globally, so that intermittent extra neural peaks cannot double the speed.
 * The selected phase may change only across a real irregular interval. */
function acousticPairs(f:Features,p:Pulse,g:Decoded,e:Evidence){
  const a=p.beats.subarray(0,p.tempo.length),b=g.times
  if(g.coverage<=.74||g.quality<=.67||b.length<24||g.downbeats.length<3||
    Math.abs(Math.log(p.bpm*g.interval/120))>.115)return
  let pairs=0,mid=0,aligned=0
  const close=(t:number,j:number)=>Math.abs(a[j]-t)<.076
  for(let i=1;i<b.length;i++){
    const j=nearest(a,b[i]),k=nearest(a,b[i-1])
    if(!close(b[i],j))continue
    aligned++
    if(j-k===2&&close(b[i-1],k)){
      pairs++
      mid+=localProbability(e.beat,a[k+1],2)
    }
  }
  if(aligned<.84*(b.length-1)||pairs<.61*(b.length-1)||mid>.14*pairs)return

  type Tick={time:number;period:number;reward:number;confidence:number;parent:number;score:number}
  const v:Tick[]=[]
  for(let i=0;i<a.length;i++){
    const t=a[i],j=nearest(b,t)
    if(t<b[0]-.62*g.interval||t>b.at(-1)!+.62*g.interval)continue
    const gap=60/p.tempo[i].bpm
    // Choose the nearer octave of the local acoustic period. The geometric
    // mean divides the levels symmetrically in log tempo.
    const local=gap*(gap<Math.SQRT1_2*g.interval?2:1)
    const period=lerp(local,g.interval,.32)
    const delta=b[j]-t
    const anchor=Math.abs(delta)<.078?localProbability(e.beat,b[j],1):0
    const bar=localProbability(e.bar,t,3)
    const reward=.8*anchor+.48*bar+.16*peak(f.onset,t,.034,.044)
    v.push({time:t+anchor*.63*delta,period,reward,confidence:lerp(p.tempo[i].confidence,anchor,.43),
      parent:-1,score:-Infinity})
  }
  if(v.length<12)return
  let end=-1
  for(let i=0;i<v.length;i++){
    const u=v[i]
    let best=u.time-v[0].time<.68*u.period?0:-Infinity
    for(let j=i-1;j>=0;j--){
      const prev=v[j],d=u.time-prev.time
      if(d>2*g.interval)break
      const ratio=d/(.5*(prev.period+u.period))
      if(ratio<.61||ratio>1.45)continue
      const candidate=prev.score-8*Math.log(ratio)**2
      if(candidate>best){best=candidate;u.parent=j}
    }
    u.score=best+u.reward-.28
    if(Number.isFinite(u.score)&&v.at(-1)!.time-u.time<.68*u.period&&(end<0||u.score>v[end].score))end=i
  }
  if(end<0)return
  const points:Tick[]=[]
  for(let i=end;i>=0;i=v[i].parent)points.push(v[i])
  points.reverse()
  if(points.length<12||levelChanges(points.map(x=>x.time)).length)return
  return {pulse:pulseFromTimes(points.map(x=>x.time),points.map(x=>x.confidence),f.duration),
    support:pairs/(b.length-1)}
}
export type Path='spectral'|'fusion'|'neural'

/** Grid choice uses pulse strength, continuity, frequency-domain evidence
 * and confidence in recurring groups. It never uses genre or track identity. */
export function choosePulse(f:Features,p:Pulse,e?:Evidence) {
  const spectral={pulse:p,path:'spectral' as Path,quality:0,agreement:0,guide:undefined as Decoded|undefined,
    decisions:[] as TimingDecision[],meterEvidence:e}
  if(!e||f.duration<2.8)return spectral
  const guide=decodeEvidence(e)
  const {times,cycle,quality,coverage}=guide
  if(times.length<5||quality<.27||!times.every(Number.isFinite))return spectral
  const acoustic=p.beats.subarray(0,p.tempo.length)
  const hits=mean(times.map(t=>+(Math.abs(acoustic[nearest(acoustic,t)]-t)<.074)))
  const agreement=2*hits*times.length/(times.length+acoustic.length)
  const clocks=compareClocks(p,guide,e,f.duration)
  const {decisions,meterEvidence}=clocks
  const result={...spectral,quality,agreement,guide,decisions,meterEvidence}
  const rate=60/guide.interval
  // Prefer a coherent, well-covered neural grid when percussion is faint
  // and a sustained bass note has masked multiple smaller pulses.
  // Only a phase-stable guide can override a dependable acoustic clock.
  const covered=quality>.67&&coverage>.74&&rate>=28&&rate<=254
  const strong=covered&&!clocks.unstable&&!clocks.veto
  const rateRatio=Math.abs(Math.log(rate/p.bpm))
  const attacks=(stamps:Float32Array)=>mean(stamps.map(t=>peak(f.onset,t,.034,.044)+.55*peak(f.flux,t,.025,.048)))
  // A confident network can mark the offbeat throughout a syncopated
  // passage. Reject that phase if a comparable clock has stronger attacks.
  const contested=rateRatio<.12&&agreement<.53&&attacks(acoustic)>1.21*attacks(times)
  if(contested&&p.pulseConfidence>.16)return result
  const unreliable=p.pulseConfidence<.30||p.pulseConfidence<.47&&!!cycle&&cycle.score>.88
  if(clocks.unstable&&!clocks.veto){
    const paired=acousticPairs(f,p,guide,e)
    if(paired){
      const {pulse,support}=paired
      decisions.push({reason:'acoustic pairs',start:pulse.beats[0],end:pulse.tempo.at(-1)!.time,
        before:p.bpm,after:pulse.bpm,support})
      return {...result,pulse,path:'fusion' as Path}
    }
  }
  const nested=strong?subdivision(p,guide,e):1
  // Phase disagreement alone does not tell us which side wandered.
  // A volatile guide has no extra influence. If the acoustic estimate is
  // itself weak and unsteady, check the proposed anchors against the
  // audio and the local pace on both sides of each apparent change.
  const weak=unreliable&&(agreement<.75||p.pulseConfidence<.19)
  const contestedPhase=covered&&!strong&&weak&&
    p.pulseConfidence<.30&&uncertainReference(p,guide,f)
  if((strong&&(nested>1||weak))||contestedPhase){
    const selected:number[]=[],confidence:number[]=[],measured:number[]=[],strength:number[]=[]
    for(let i=0;i<times.length;i++){
      const t=times[i]
      if(t>=f.duration)break
      if(nested===2&&insertedNote(times,i))continue
      const prev=selected.at(-1)
      if(prev!==undefined){
        const missing=Math.round((t-prev)/guide.interval)
        if(missing>=2&&Math.abs((t-prev)/guide.interval-missing)<.22&&missing<=5){
          for(let j=1;j<missing;j++){
            const mid=lerp(prev,t,j/missing)
            const a=acoustic[nearest(acoustic,mid)]
            if(Math.abs(mid-a)<.05&&peak(f.onset,a)>.25){
              selected.push(a);confidence.push(.32)
              // This attack fits the missing slot and the acoustic grid.
              // Keep it when the two clocks normally agree. Otherwise
              // require local network support, even below peak threshold.
              if(contestedPhase&&(agreement>=.75||localProbability(e.beat,a,1)>.15)){
                measured.push(a);strength.push(.32)
              }
            }
          }
        }
      }
      selected.push(t)
      const value=localProbability(e.beat,t,1)*(.46+.54*quality)
      confidence.push(value)
      if(contestedPhase){measured.push(t);strength.push(value)}
    }
    if(selected.length>=5){
      if(contestedPhase){
        // A neutral navigation clock is no evidence of subdivisions.
        // Never introduce extra level switches while trying to repair them.
        const before=levelChanges(selected).length
        const local=p.pulseConfidence?constrainProposal(f,p,measured,strength,e):null
        const valid=local&&levelChanges(local.points).length<=before
        const pulse=valid?pulseFromTimes(local.points,local.confidence,f.duration)
          :pulseFromTimes(selected,confidence,f.duration)
        decisions.push({reason:'weak acoustic grid',start:0,end:f.duration,
          before,after:levelChanges(pulse.beats.subarray(0,pulse.tempo.length)).length})
        return {...result,pulse,path:'fusion' as Path}
      }
      const pulse=pulseFromTimes(selected,confidence,f.duration)
      if(nested>1)decisions.push({reason:'subdivision',start:times[0],end:times.at(-1)!,
        before:p.bpm,after:pulse.bpm,support:hits})
      return {...result,pulse,path:'neural' as Path}
    }
  }
  const resolveLevel=(base:Pulse)=>{
    const points=repairLevels(f,base,guide,e,clocks)
    if(!points)return base
    return pulseFromTimes(points.map(x=>x.time),points.map(x=>x.strength),f.duration)
  }
  if(agreement<.53){
    const pulse=resolveLevel(p)
    return pulse===p?result:{...result,pulse,path:'fusion' as Path}
  }
  // When the two estimators agree about the pulse level, bias uncertain
  // local maxima toward each other. Preserve individually expressive timing.
  const beats=p.beats.slice()
  const tempo=p.tempo.map((tp,i)=>{
    const t=tp.time,j=nearest(times,t)
    const delta=times[j]-t
    // The rejection interval has a two-tick guard either side for bar
    // voting. Adjacent aligned edge ticks can keep their original small
    // correction. Never add leverage there or move a displaced interior.
    const interior=clocks.reject[i]&&clocks.reject[i-2]&&clocks.reject[i+2]
    if(interior||Math.abs(delta)>Math.min(.086,13/tp.bpm))return tp
    // A highly peaked output can belong to a displaced or changing
    // clock. Increase leverage only for a phase-stable clock and only
    // inside a locally corroborated run of one-to-one matches.
    const reliable=strong&&quality>.8&&localProbability(e.beat,times[j],1)>.9&&
      i>0&&i+1<acoustic.length&&j>0&&j+1<times.length&&
      Math.abs(acoustic[i-1]-times[j-1])<.074&&Math.abs(acoustic[i+1]-times[j+1])<.074
    const weight=quality*(.15+(reliable?.72:.53)*(1-tp.confidence))
    const time=t+weight*delta
    beats[i]=time
    return {...tp,time,confidence:lerp(tp.confidence,localProbability(e.beat,times[j]),.23*quality)}
  })
  return {...result,pulse:resolveLevel({...p,beats,tempo,pulseConfidence:mean(tempo.map(x=>x.confidence))}),path:'fusion' as Path}
}
