/** A repeated phrase can survive drastic changes of instrumentation.
 * Find a cycle of observed bars from both the movement of tonal context
 * and the placement of acoustic entrances. Do not extrapolate into Flow.
 * No assumed time signature, subdivision count or preferred bar length. */
import { clamp, smooth } from '../math.ts'
import { cosine, mean, peak, percentile } from './curves.ts'
import { local, portion, type Changes } from './changes.ts'
import type { Features } from './features.ts'
import type { Measures } from './measure.ts'
import type { Layers } from './layers.ts'
import { lockAt, type Timing } from './timing.ts'
import type { ContextPrediction } from './form-context.ts'

interface Unit {
  onset:number;impact:number;innovation:number;before:number;level:number;tonal:number
  time:number;end:number;bar:number;qualified:boolean
  learned:number;change:number;shape:Float32Array;voice:number
}
export type Cycle={
  start:number;end:number;period:number;phase:number
  support:number;consistency:number;entries:{start:number;support:number;accent:number}[]
}

function describe(f:Features,m:Measures,l:Layers,timing:Timing,d:Changes,prediction?:ContextPrediction){
  return m.bars.map(({start:t,end,meter},bar):Unit=>{
    const length=end-t
    const width=length*.52
    const avg=(a:Float32Array)=>portion(a,t,t+length)
    const shape=new Float32Array(24)
    let change=0
    for(let i=0;i<2;i++){
      const a=Math.round((t+length*i/2)*l.chords.hz)
      const stop=Math.min(l.chords.profile.length/12,Math.max(a+1,Math.round((t+length*(i+1)/2)*l.chords.hz)))
      for(let j=Math.max(0,a);j<stop;j++){
        for(let k=0;k<12;k++)shape[i*12+k]+=l.chords.profile[j*12+k]
        if(!i)change=Math.max(change,l.chords.change[j])
      }
      let s=0
      for(let k=i*12;k<(i+1)*12;k++)s+=shape[k]/12
      for(let k=i*12;k<(i+1)*12;k++)shape[k]-=s
    }
    const before=portion(d.drive,t-width,t-.03),level=portion(d.drive,t,t+width)
    const onset=peak(f.onset,t,.052,.11)
    const impact=clamp(.65*onset+.35*smooth(-.025,.18,level-before))
    const innovation=clamp(.51*local(d.novelty,t)+.25*local(d.arrival,t)+.24*local(d.release,t))
    const qualified=length>.45&&length<6.2&&t>=0&&end<=f.duration+.07&&meter.confidence>=.28&&
      Math.min(lockAt(timing,t),lockAt(timing,t+width),lockAt(timing,end-.03))>.65
    let learned=0
    if(prediction)for(let k=Math.max(0,Math.floor(t*4-3));k<=Math.min(prediction.p.length-1,Math.ceil(t*4+3));k++)
      learned=Math.max(learned,prediction.p[k]*Math.exp(-((k/4-t)**2)/.36))
    const tonal=portion(l.tonal,t,end,l.hz)
    return {shape,time:t,end,bar,qualified,learned,impact,onset,change,innovation,before,level,tonal,voice:avg(d.line)}
  })
}

export function rotations(f:Features,m:Measures,l:Layers,timing:Timing,d:Changes,prediction?:ContextPrediction){
  const u=describe(f,m,l,timing,d,prediction)
  const cycles:Cycle[]=[]
  for(let from=0;from<u.length;){
    const first=u[from]
    if(!first.qualified){from++;continue}
    const span=first.end-first.time
    let end=from+1
    while(end<u.length&&u[end].qualified&&Math.abs(u[end].time-u[end-1].end)<.12&&
      Math.abs(Math.log((u[end].end-u[end].time)/span))<.32)end++
    const part=u.slice(from,end)
    from=end
    const n=part.length
    if(n<9)continue
    const timingRange=(part[n-1].end-first.time)/n
    const limit=Math.min(36,Math.floor(n/2.5),Math.floor(43/timingRange))
    if(limit<2)continue
    const rough=part.map(x=>.49*x.innovation+.21*x.change+.29*x.impact+.19*x.learned)
    const middle=percentile(rough,.5),high=percentile(rough,.94)
    const accents=rough.map(v=>clamp(.46+.5*(v-middle)/Math.max(.16,high-middle),.04,1))
    const contrasts=Array.from({length:limit+2},(_,lag)=>{
      if(!lag)return 0
      let weight=0,total=0
      for(let j=lag;j<n;j++){
        const a=part[j-lag],b=part[j]
        const w=smooth(.03,.44,Math.min(a.tonal,b.tonal))
        const held=Math.abs(a.level-b.level)+Math.abs(a.voice-b.voice)
        total+=w*cosine(a.shape,b.shape)+.24*(1-clamp(held))
        weight+=w+.24
      }
      return total/Math.max(.01,weight)
    })
    const typical=percentile(contrasts.slice(1),.59)
    let best=0
    let chosen:Cycle|undefined
    for(let period=2;period<=limit;period++){
      if(period*timingRange<5.4)continue
      const harmonic=contrasts[period]
      const localEdge=harmonic-.5*(contrasts[period-1]+contrasts[period+1])
      const periodicity=smooth(.009,.17,harmonic-typical+.57*localEdge)
      const votes=[]
      for(let phase=0;phase<period;phase++){
        const entries=[]
        for(let k=phase;k<n;k+=period){
          const a=part[k]
          if(a.time<2.1||a.end>f.duration-1.6)continue
          const evidence=.32*accents[k]+.45*a.learned+.16*a.impact+.07*a.innovation
          entries.push({start:a.time,accent:accents[k],support:evidence})
        }
        if(entries.length<3)continue
        const score=mean(entries.map(e=>e.support))
        const support=mean(entries.map(e=>smooth(.3,.70,e.support)))
        const consistency=.71*score+.29*support
        votes.push({phase,consistency,entries})
      }
      votes.sort((a,b)=>b.consistency-a.consistency)
      if(!votes.length)continue
      const {phase,consistency,entries}=votes[0]
      const margin=consistency-(votes[1]?.consistency??consistency)
      const confidence=clamp(.44*periodicity+.42*smooth(.42,.72,consistency)+
        .20*smooth(.01,.17,margin))*smooth(1.86,3.8,n/period)
      const value=confidence+.14*consistency+.062*Math.log(Math.min(8,entries.length))-.04*Math.log(period)
      if(value>best){
        best=value
        chosen={start:first.time,end:part[n-1].end,period,phase,support:confidence,consistency,entries}
      }
    }
    if(chosen)cycles.push(chosen)
  }
  return cycles
}

/** A regular response an entire bar after the entrance is a common
 * orchestration pattern. Where tonal recurrence is ambiguous, two or
 * more independently detected section starts can settle its phase.
 * Change the bar hypothesis, never apply a free timing offset. */
export function anchorCycles(cycles:Cycle[],bars:Measures['bars'],edges:ReadonlyArray<{start:number}>){
  for(const block of cycles){
    if(block.support<.54||block.support>.86)continue
    const frames=bars.filter(b=>b.start>=block.start&&b.start<block.end)
    const votes=new Uint16Array(block.period)
    for(const entry of edges){
      if(entry.start<block.start||entry.start>=block.end||entry.start<1.6)continue
      const i=frames.findIndex(x=>Math.abs(x.start-entry.start)<.10)
      if(i>=0)votes[i%block.period]++
    }
    const phase=votes.indexOf(Math.max(...votes))
    if(phase===block.phase||votes[phase]<2||votes[phase]<votes[block.phase]+2)continue
    const count=Math.floor((frames.length-1-phase)/block.period)+1
    if(votes[phase]/count<.46)continue
    const score=votes[phase]/count
    block.phase=phase
    block.entries=frames.flatMap(({start},i)=>i%block.period===phase&&start>1.8?
      [{start,support:.45+.36*score,accent:.34+.42*score}]:[])
    block.consistency=Math.max(block.consistency,score)
  }
}
