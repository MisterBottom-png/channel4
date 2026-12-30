import type { Decoded } from './tracker.ts'
import type { ClockComparison, TimingDecision } from './level.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Evidence } from './beat-model.ts'
import { clamp } from '../math.ts'
import { average, indexAt, mean, peak, percentile } from './curves.ts'

type Range={lo:number;hi:number;period:number;bounded:boolean}
type Point={time:number;strength:number}
const similar=(a:number,b:number,width=.15)=>Math.abs(Math.log(a/b))<width
const prob=(v:Float32Array,t:number)=>{
  let m=-100
  for(let i=Math.max(0,Math.round(50*t)-2);i<Math.min(v.length,Math.round(50*t)+3);i++)m=Math.max(m,v[i])
  return 1/(1+Math.exp(-m))
}
function nearest(a:Float32Array,t:number){
  const i=indexAt(a,t)
  return i+1<a.length&&Math.abs(t-a[i])>Math.abs(t-a[i+1])?i+1:i
}
function ranges({a,changes,unstable}:ClockComparison){
  const spans:Range[]=[]
  for(let k=1;k<changes.length;k++){
    const prev=changes[k-1],next=changes[k]
    if(!similar(prev.left,next.right)||!similar(prev.right,next.left))continue
    spans.push({lo:prev.at,hi:next.at,period:.5*(prev.left+next.right),bounded:true})
  }
  // With only one edge there is no returning phase. Require a consistent
  // guide across the edge and stronger evidence for the entire disputed side.
  if(!unstable&&changes.length===1){
    const x=changes[0]
    spans.push({lo:0,hi:x.at,period:x.right,bounded:false},{lo:x.at,hi:a.length-1,period:x.left,bounded:false})
  }
  return spans
}
function verify(f:Features,{a,unstable}:ClockComparison,g:Decoded,e:Evidence,r:Range){
  const {lo,hi,period, bounded}=r
  const b=g.times
  // Many recordings end in an unmetered reverb tail. Extrapolated
  // acoustic ticks after the final played attack do not refute an
  // otherwise uninterrupted tempo. Never trim a non-quiet continuation.
  const final=b.at(-1)!
  const fade=!bounded&&hi===a.length-1&&a[hi]-final>period*2&&
    average(f.onset,final+.48,a[hi])<.055&&average(f.energy,final+.48,a[hi])<.14&&
    peak(f.onset,final+1,0,a[hi]-final)<.45
  const stop=fade?nearest(a,final):hi
  const duration=a[stop]-a[lo]
  if(hi-lo<12||duration<Math.max(6,period*10))return
  const gaps:number[]=[]
  for(let i=lo;i<hi;i++)gaps.push(a[i+1]-a[i])
  const actual=percentile(gaps,.5)
  const faster=actual<period
  if(!similar(actual/period,faster?.5:2,.13))return
  if(mean(gaps.map(s=>+similar(s,actual,.19)))<.71)return
  const first=indexAt(b,a[lo]),last=indexAt(b,a[hi])
  const close=(t:number)=>Math.abs(t-a[nearest(a,t)])<Math.min(.083,.24*actual)
  const attack=(t:number)=>peak(f.onset,t,.034,.045)+.55*peak(f.flux,t,.025,.048)
  let support=0,matched=0,runs=0,longest=0,entries=0,extras=0
  for(let i=first;i<last;i++){
    const x=b[i],y=b[i+1],d=y-x
    if(!similar(d,period)||Math.min(prob(e.beat,x),prob(e.beat,y))<.73){
      runs=0
      continue
    }
    const span=Math.max(0,Math.min(y,a[hi])-Math.max(a[lo],x))
    support+=span
    runs+=span
    longest=Math.max(longest,runs)
    if(faster){
      // A repeated physical 2:1 relation and a quiet *model* midpoint.
      // Loud inner attacks can be subdivisions even at full volume.
      if(close(x)&&close(y)&&nearest(a,y)-nearest(a,x)===2&&prob(e.beat,(x+y)/2)<.22)matched+=span
    }else{
      // Reinstating a missing beat needs an independent attack between
      // the acoustic anchors. A silent interval alone is insufficient.
      const ax=close(x),ay=close(y)
      if(ax!==ay){
        const mid=ax?y:x,base=ax?x:y
        if(attack(mid)>.17)matched+=span
        extras+=attack(mid);entries+=attack(base)
      }
    }
  }
  if(!faster&&extras<.57*entries)return
  const threshold=!bounded?.83:unstable?.71:.64
  if(matched/duration<threshold||support/duration<threshold+.07||longest<Math.min(10,period*8))return
  // Corroboration across a seam distinguishes a correction from a second
  // tracker making the same speed change. A sustained following of the
  // acoustic tempo on *both* sides of an edit wins.
  function bridge(at:number){
    const k=nearest(b,at)
    if(k<5||k+5>=b.length)return false
    for(let i=k-5;i<k+5;i++)if(!similar(b[i+1]-b[i],period,.17))return false
    return true
  }
  if(!(lo>0&&bridge(a[lo])||hi<a.length-1&&bridge(a[hi])))return
  return {faster,actual,support:matched/duration,stop}
}

/** Rejoin the original clock at both boundaries. This shortest path has
 * candidates only at observed peaks, retains both endpoint times and
 * prohibits micro-beats, duplicated peaks and arbitrarily long seams. */
function connect(p:Pulse,f:Features,g:Decoded,e:Evidence,lo:number,hi:number,period:number,faster:boolean){
  const a=p.beats,start=a[lo],end=a[hi]
  const atoms:Point[]=[]
  for(let i=lo;i<=hi;i++)atoms.push({time:a[i],strength:p.tempo[i].confidence})
  for(let i=indexAt(g.times,start);i<g.times.length&&g.times[i]<end;i++){
    const t=g.times[i]
    if(t<=start||Math.abs(a[nearest(a,t)]-t)<.045)continue
    const confidence=prob(e.beat,t)
    if(confidence<.63)continue
    // An isolated phase slip cannot compete against a supported run.
    if(!similar(t-g.times[i-1],period,.18)&&!similar(g.times[i+1]-t,period,.18))continue
    if(!faster&&peak(f.onset,t)<.075&&peak(f.flux,t)<.12)continue
    atoms.push({time:t,strength:confidence*.82})
  }
  atoms.sort((x,y)=>x.time-y.time)
  const cadence=Math.abs(g.times.at(-1)!-end)<.065&&hi<p.tempo.length-1&&prob(e.beat,end)>.65
  const score=new Float64Array(atoms.length).fill(-Infinity),prev=new Int32Array(atoms.length)
  score[0]=0
  for(let i=1;i<atoms.length;i++){
    const {time:t,strength:q}=atoms[i]
    const vote=.31*q+.31*peak(f.onset,t)+.86*prob(e.beat,t)+.14*prob(e.bar,t)
    for(let j=i-1;j>=0;j--){
      const ratio=(t-atoms[j].time)/period
      if(ratio>(cadence&&i===atoms.length-1?1.52:1.36))break
      if(ratio<.68)continue
      const value=score[j]+vote-.94-19*Math.log(ratio)**2
      if(value>score[i]){score[i]=value;prev[i]=j}
    }
  }
  if(!Number.isFinite(score.at(-1)!))return
  const path:Point[]=[]
  for(let i=atoms.length-1;i>0;i=prev[i])path.push(atoms[i])
  path.push(atoms[0])
  return path.reverse()
}

export function repairLevels(f:Features,p:Pulse,g:Decoded,e:Evidence,clocks:ClockComparison){
  if(g.quality<.53||g.coverage<.67||!clocks.changes.length)return
  const edits:{lo:number;hi:number;points:Point[];note:TimingDecision}[]=[]
  for(const candidate of ranges(clocks)){
    const evidence=verify(f,clocks,g,e,candidate)
    if(!evidence)continue
    const {faster,actual,support,stop}=evidence
    const lo=Math.max(0,candidate.lo-2),hi=Math.min(p.tempo.length-1,candidate.hi+2)
    if(edits.length&&lo<=edits.at(-1)!.hi)continue
    const period=clamp(candidate.period,.9*actual*(faster?2:.5),1.1*actual*(faster?2:.5))
    const end=stop<candidate.hi?stop:hi
    const points=connect(p,f,g,e,lo,end,period,faster)
    if(!points)continue
    edits.push({lo,hi,points,note:{start:p.beats[candidate.lo],end:p.beats[stop],
      reason:faster?'faster notes':'missed pulse',before:60/actual,after:60/period,support}})
  }
  if(!edits.length)return
  const points:Point[]=p.tempo.map((tp,i)=>({time:p.beats[i],strength:tp.confidence}))
  for(const edit of edits.reverse()){
    points.splice(edit.lo,edit.hi-edit.lo+1,...edit.points)
    clocks.decisions.push(edit.note)
  }
  return points
}
