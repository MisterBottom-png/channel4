/** A second path on isolated acoustic attacks. The normal tempogram
 * remains available. This solver uses the change in inter-attack interval
 * rather than assuming a constant tempo inside each 9.3 s window. */
import { clamp, lerp } from '../math.ts'
import type { Features } from './features.ts'
import type { Measures, Meter, Bar } from './measure.ts'
import type { Pulse } from './pulse.ts'
import { HZ, blur, indexAt, mean, peak, percentile } from './curves.ts'

type Strike={time:number;power:number;weight:number;independent:number}
type State={period:number;slope:number;score:number;parent:number;via:number;steps:number}
const median=(x:number[])=>percentile(x,.5)
function strikes(f:Features){
  const events:Strike[]=[]
  const floor=blur(f.onset,95)
  // Only the *rise* proposes an onset. Measure flux and subsequent
  // integrated energy independently, outside the beam.
  for(let i=1;i<f.onset.length-1;i++){
    const v=f.onset[i]
    if(v<=f.onset[i-1]||v<f.onset[i+1]||v<.10||v<1.6*floor[i])continue
    const weight=clamp((v-floor[i])/(.21+1.4*floor[i]))
    if(weight<.24)continue
    const t=i/HZ
    const prev=events.at(-1)
    if(prev&&prev.time>t-.09){
      if(prev.weight>=weight)continue
      events.pop()
    }
    let power=0,base=0
    for(let k=0;k<8;k++){
      power+=(f.loudness[i+k-2]||0)**2
      base+=(f.loudness[i-k-3]||0)**2
    }
    const attack=Math.sqrt(power)
    const excess=clamp((attack-Math.sqrt(base))/(attack+.0001))
    events.push({time:t,weight,power:attack,independent:excess*(.62+.38*peak(f.flux,t,.06,.05))})
  }
  return events
}

const MAX=7
function beam(events:Strike[]){
  // At most six candidate parents, three counts and seven distinct
  // adjacent tempi per event. Stable ties favor the earlier iteration.
  const path:State[][]=[]
  const start:State={score:0,period:0,slope:0,parent:-1,via:0,steps:0}
  let best=-Infinity,at=-1
  for(let i=0;i<events.length;i++){
    const candidates:State[]=[]
    const hit=events[i]
    if(i<3)candidates.push({...start,score:-.65*i})
    let skipped=0
    for(let j=i-1;j>=0&&j>=i-6;j--){
      const d=hit.time-events[j].time
      if(d>6.6)break
      for(let steps=1;steps<=3;steps++){
        const step=d/steps
        if(step<.175||step>3.1)continue
        let via=-1,score=-Infinity,slope=0
        for(let l=0;l<path[j].length;l++){
          const parent=path[j][l]
          const delta=parent.period?Math.log(step/parent.period):0
          const error=delta-.55*parent.slope
          // Permit the edge of a new tempo. A single isolated inserted
          // attack must pay for entering AND leaving the new regime.
          const inertia=Math.min(1.74,16*error*error+2.25*delta*delta)
          const value=parent.score-inertia
          if(value>score){via=l;score=value;slope=Math.abs(delta)>.23?0:delta}
        }
        if(via<0)continue
        score+=.53+.47*hit.weight-.31*skipped-.47*(steps-1)
        candidates.push({period:step,slope,parent:j,via,score,steps})
      }
      skipped+=events[j].weight
    }
    const row:State[]=[]
    for(const state of candidates.sort((a,b)=>b.score-a.score)){
      if(row.some(prev=>Math.abs(prev.period-state.period)<.057*state.period))continue
      row.push(state)
      if(row.length>=MAX)break
    }
    if(!row.length)return
    path.push(row)
    if(i>=events.length-3&&row[0].score>best){best=row[0].score;at=i}
  }
  const route:Strike[]=[]
  for(let i=at,k=0;i>=0;){
    const s=path[i][k]
    route.push(events[i])
    for(let j=1;j<s.steps;j++)
      route.push({time:events[i].time-s.period*j,weight:0,power:0,independent:0})
    i=s.parent;k=s.via
  }
  return route.reverse()
}

/** Robust strength profile across repeated cycles. Repeated
 * omissions have no power to win beat one. The second-best group tells
 * us when the same acoustics fit several written interpretations. */
function periodicity(notes:Strike[]){
  const normalized=notes.map((n,i)=>{
    const scale=percentile(notes.slice(Math.max(0,i-12),i+13).map(x=>x.power),.96)
    return scale>.01?clamp(n.power/scale,0,1.3):0
  })
  const results=[]
  for(let n=2;n<=12&&n*4<=notes.length;n++){
    const rows=Array.from({length:n},()=>[] as number[])
    normalized.forEach((v,i)=>{if(v)rows[i%n].push(v)})
    if(rows.some(r=>r.length<3))continue
    const profile=rows.map(median)
    const phase=profile.indexOf(Math.max(...profile)),level=median(profile)
    const other=profile.filter((_,k)=>k!==phase)
    const margin=profile[phase]-Math.max(...other)
    if(margin<.105)continue
    let strong=0,weak=0,wins=0,norm=0,error=0,spread=0
    const cut=.5*(profile[phase]+Math.max(...other))
    for(let i=0;i<normalized.length;i++){
      const v=normalized[i]
      if(!v)continue
      error+=Math.abs(v-profile[i%n])
      spread+=Math.abs(v-level)
      if(i%n===phase){wins+=Number(v>cut);strong++}
      else {weak+=Number(v>cut);norm++}
    }
    const specificity=clamp(wins/strong-weak/Math.max(1,norm))
    const explained=clamp(1-error/(.01+spread))
    const support=specificity*clamp(.45+2.6*margin)*(.08+.92*explained)
    results.push({n,phase,profile,margin,explained,support})
  }
  return results.sort((a,b)=>b.support-a.support||a.n-b.n)
}

const near=(p:Pulse,t:number)=>{
  const i=indexAt(p.beats,t)
  return Math.min(Math.abs(t-p.beats[i]),Math.abs(p.beats[i+1]-t))
}

export function strikePath(f:Features,p:Pulse){
  const events=strikes(f)
  if(events.length<10||events.length>f.duration*7)return
  // Never infer a beat from a flat envelope or a long gap.
  const supported=mean(events.map(e=>e.independent))
  if(supported<.28)return
  const notes=beam(events)
  if(!notes||notes.length<10)return
  const times=notes.map(n=>n.time)
  const periods=times.slice(1).map((t,i)=>t-times[i])
  const med=median(periods)
  const nearStart=times[0]<Math.max(.7,1.34*med)
  const nearEnd=f.duration-times.at(-1)!<Math.max(.7,1.34*med)
  const holes=notes.filter(e=>!e.power).length
  const precision=1-holes/notes.length,recall=(notes.length-holes)/events.length
  const periodRatio=percentile(periods,.85)/Math.max(.01,percentile(periods,.15))
  let smooth=0,edits=0
  for(let i=1;i<periods.length;i++){
    const v=Math.log(periods[i]/periods[i-1])
    smooth+=Number(Math.abs(v)<.13)
    if(Math.abs(v)>.36)edits++
  }
  const continuity=smooth/(periods.length-1)
  const baseline=mean(times.map(t=>Number(near(p,t)<.075)))
  const cycle=periodicity(notes)[0]
  // When the incumbent has the moving tempo right, the beam may be
  // following a quiet pickup between *each* pair of strong attacks. A
  // speed change needs comparable energy beyond the incumbent clock.
  const inside:number[]=[],outside:number[]=[]
  for(const n of notes)if(n.power)(near(p,n.time)<.064?inside:outside).push(n.power)
  const subdivisions=outside.length>notes.length*.15&&inside.length>notes.length*.32&&
    median(outside)<.67*median(inside)
  const confidence=clamp(precision*recall*continuity*(.48+supported*.63))
  const clear=nearStart&&nearEnd&&recall>.85&&precision>.78&&continuity>.87&&edits<=Math.max(2,periods.length*.026)&&supported>.54
  const replacement=clear&&!subdivisions&&periodRatio>1.27&&baseline<.87&&confidence>.59&&
    (!edits||cycle?.support>.49)
  return {times,notes,periods,med,nearStart,nearEnd,precision,recall,periodRatio,edits,continuity,supported,confidence,cycle,baseline,clear,replacement}
}
export type StrikePath=NonNullable<ReturnType<typeof strikePath>>
export function asPulse(path:StrikePath):Pulse{
  const {times,periods,notes,confidence}=path
  const tempo=times.map((time,i)=>{
    const local=periods.slice(Math.max(0,i-2),i+3)
    const m=median(local)
    const period=mean(local.filter(d=>Math.abs(Math.log(d/m))<.26))
    return {time,bpm:60/period,confidence:confidence*lerp(.43,1,notes[i].weight)}
  })
  const end=times.at(-1)!,step=60/tempo.at(-1)!.bpm
  const beats=Float32Array.from([...times,...Array.from({length:18},(_,i)=>end+step*(i+1))])
  return {tempo,beats,bpm:Math.round(600/path.med)/10,pulseConfidence:mean(tempo.map(t=>t.confidence))}
}

/** A clear accent on a slower/faster path can fix grouping without
 * requiring that path to set the playable pulse. Use seconds for every
 * boundary and preserve any coherent half-time reading. */
export function accentCycle(path:StrikePath,p:Pulse,m:Measures,duration:number){
  const cycle=path.cycle
  if(!path.clear||!cycle||cycle.support<.62||cycle.explained<.65)return m
  const {n,phase,profile}=cycle
  const prior=m.meter
  const d=path.med
  const ratio=path.times.length/p.tempo.length
  // Restrict this override to one-to-one or interleaved times, not a
  // rational coincidence at the ends of two unrelated tempo contours.
  const scale=ratio<1.42?1:2
  if(Math.abs(ratio/scale-1)>.105)return m
  const local=(t:number)=>{
    const i=indexAt(p.beats,t)
    return i+clamp((t-p.beats[i])/(p.beats[i+1]-p.beats[i]))
  }
  let aligned=0
  for(const t of path.times){
    const j=local(t)*scale
    aligned+=Number(Math.abs(Math.round(j)-j)<.16)
  }
  if(aligned<.9*path.times.length)return m
  const times=path.times.filter((_,i)=>i%n===phase)
  const agrees=times.filter(t=>m.downbeats.length&&Math.abs(m.downbeats[indexAt(m.downbeats,t+.06)]-t)<.061)
  const compound=n>=6&&n%3===0&&d<.47
  if(prior){
    const same=agrees.length===times.length&&agrees.length===m.downbeats.length
    const nested=prior.pulses*scale<n&&Number.isInteger(n/(prior.pulses*scale))
    // Preserve a coherent shorter cycle when a later harmonic of that
    // cycle also fits. An interleaved ternary reading specifically needs
    // the secondary accent(s) three subdivisions apart.
    const triple=compound&&Array.from({length:n/3},(_,k)=>{
      const i=(phase+3*k)%n
      return profile[i]-Math.max(profile[(i+1)%n],profile[(i+2)%n])
    }).every(x=>x>.13)
    if(!triple&&nested&&agrees.length>.84*times.length)return m
    if(same&&(!triple||prior.numerator===n))return m
  }

  // Secondary accents partition the cycle. Test all sums of two and
  // three. Center the evidence so extra partitions pay for themselves.
  const min=percentile(profile,.12)
  const value=new Float64Array(n+1).fill(-Infinity),step=new Uint8Array(n+1)
  value[0]=0
  for(let i=2;i<=n;i++)for(const g of [2,3]){
    if(i<g)continue
    const excess=i===n?0:profile[(i+phase)%n]-min-.12
    const v=value[i-g]+excess+Number(compound&&g===3)*.035
    if(v>value[i]){value[i]=v;step[i]=g}
  }
  const groups:number[]=[]
  for(let k=n;k>0;k-=step[k])groups.unshift(step[k])
  const meter:Meter={groups,numerator:n,denominator:n>4&&(d<.39||compound)?8:4,pulses:n/scale,
    confidence:cycle.support*path.confidence}
  const bars:Bar[]=times.map((t,i)=>({start:t,end:times[i+1]??Math.min(duration,t+n*d),beat:local(t),meter}))
  return {bars,downbeats:Float32Array.from(times),meter,accent:m.accent}
}
