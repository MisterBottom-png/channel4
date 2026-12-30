/** Challenge a conflicted clock using evidence from the recording. Keep
 * the released estimator as a complete candidate, including its acoustic
 * phase and subdivision repairs. Input and output times are PCM seconds. */
import { clamp, lerp } from '../math.ts'
import { cosine, indexAt, peak, percentile } from './curves.ts'
import type { Features } from './features.ts'
import type { Evidence } from './beat-model.ts'
import type { Choice } from './entrances.ts'
import type { Pulse } from './pulse.ts'
import { levelChanges } from './level.ts'
import { localProbability, pulseFromTimes } from './tracker.ts'

function support(f:Features,t:number,d:number){
  const before=Math.round((t-clamp(.26*d,.09,.19))*25)*12
  const after=Math.round((t+clamp(.26*d,.09,.19))*25)*12
  const chord=before<0||after+12>f.chroma.length?0:1-cosine(
    f.chroma.subarray(before,before+12),f.chroma.subarray(after,after+12))
  const attack=peak(f.onset,t,.034,.044)
  const energy=peak(f.flux,t,.025,.048)
  return .41*attack+.39*energy+.20*chord
}
const quant=(times:Float32Array,q:number)=>percentile(times.slice(1).map((t,i)=>t-times[i]),q)
function comparison(f:Features,times:Float32Array){
  const period=quant(times,.5)
  let hit=0,off=0
  for(let i=0;i<times.length-1;i++){
    const t=times[i],d=clamp(times[i+1]-t,period*.6,period*1.6)
    hit+=support(f,t,d)
    off+=support(f,t+.5*d,d)
  }
  return {hit:hit/(times.length-1),off:off/(times.length-1),period,
    spread:Math.log(quant(times,.85)/quant(times,.15)),changes:levelChanges(times).length}
}
export function contest(f:Features,p:Pulse,c:Choice){
  const g=c.guide
  if(!g||c.path==='neural'||g.times.length<16||p.tempo.length<12||g.quality<.39||g.coverage<.48||
    g.confidence<.76||c.decisions.some(d=>d.reason!=='unstable guide'&&d.reason!=='offbeat'))return
  const a=comparison(f,p.beats.subarray(0,p.tempo.length)),b=comparison(f,g.times)
  const power=p.pulseConfidence
  const relative=b.hit/(a.hit+.001)
  const phase=(b.hit-b.off)-(a.hit-a.off)
  const soft=power<.22
  const mobile=a.spread>.075
  const slip=c.decisions.some(d=>d.reason==='offbeat')
  const displaced=slip&&(!mobile||relative<1||power>.55)
  const extra=b.changes>a.changes
  const priorLocked=power>.6||!mobile&&power>.21
  if(displaced||priorLocked||b.hit<.085||relative<.83)return
  // Prefer a new level only with independent support. A bar hit alone
  // cannot decide 87 vs 174. A periodic but silent proposal receives no vote.
  const convincing=relative>=1.06&&phase>-.035
  const expressive=soft&&(relative>.93||phase>.02)&&g.regularity>.55
  if(!(expressive||convincing&&g.quality>.5))return
  const stable=(!extra&&g.regularity>.72||soft&&g.regularity>.65)
  const weight=clamp(.45*relative+.28*g.regularity+.27*g.confidence-.13*power)
  return {a,b,extra,slip,soft,stable,weight,relative,phase}
}

/** Nodes are maxima. Edges propose a number of intervals between them.
 * Missed slots require actual acoustic or subthreshold neural evidence.
 * Every maximum must pay for a sharp speed change, and skipping a high
 * peak on the way to a steadier level incurs a cost. Bounds of 3×4×6
 * predecessors per peak keep the search linear in track length. */
type Edge={d:number;steps:number;via:number;k:number;value:number;accel:number}
function connect(f:Features,e:Evidence,p:Pulse,t:Float32Array){
  const n=t.length
  const scores=Array.from(t,x=>localProbability(e.beat,x,1))
  const delta=t.slice(1).map((x,i)=>x-t[i])
  const gaps=Array.from(t,(_,i)=>percentile(delta.subarray(Math.max(0,i-8),i+8),.5))
  const path:Edge[][]=[[{d:gaps[0],value:0,steps:0,via:-1,k:0,accel:0}]]
  for(let i=1;i<n;i++){
    const candidate:Edge[]=[]
    let skipped=0
    for(let j=i-1;j>=0&&j>=i-3;j--){
      const duration=t[i]-t[j]
      const target=Math.sqrt(gaps[i]*gaps[j])
      for(let steps=1;steps<=4;steps++){
        const d=duration/steps
        if(steps>1&&(d<.19||d<target*.65||d>target*1.6))continue
        if(j<i-1&&(d>target*1.7||duration>3.1))continue
        let strength=0
        for(let l=1;l<steps;l++){
          const x=t[j]+d*l
          const v=support(f,x,d),h=localProbability(e.beat,x,2)
          const b=indexAt(p.beats,x+.049)
          const near=Math.abs(p.beats[b]-x)<.05&&p.tempo[b]?.confidence>.18
          if((v<.09&&!near&&h<.17)||(v<.055&&h<.29)){strength=-Infinity;break}
          strength+=.32*h+.18*Number(near)+.28*v-.55
        }
        if(!Number.isFinite(strength))continue
        let best=-Infinity,k=0,accel=0
        for(const [z,u] of path[j].entries()){
          const change=Math.log(d/u.d)
          const err=change-.40*u.accel
          const tension=Math.min(1.48,8.5*err*err+.24*Math.abs(change))
          const value=u.value-tension
          if(value>best){best=value;k=z;accel=Math.abs(change)<.22?change:0}
        }
        const global=Math.min(.57,2.4*Math.log(d/target)**2)
        candidate.push({d,steps,k,via:j,value:best+strength-global-skipped,accel})
      }
      skipped+=.14+.62*scores[j]+.40*localProbability(e.bar,t[j],2)
    }
    const kept:Edge[]=[]
    for(const row of candidate.sort((a,b)=>b.value-a.value)){
      if(kept.some(c=>Math.abs(c.d-row.d)<.07*row.d))continue
      kept.push(row)
      if(kept.length===6)break
    }
    path.push(kept)
  }
  const times:number[]=[],weights:number[]=[]
  for(let i=n-1,k=0;i>=0;){
    const u=path[i][k]
    times.push(t[i]);weights.push(scores[i])
    for(let j=1;j<u.steps;j++){
      const target=t[i]-j*u.d
      const k=indexAt(p.beats,target+.048),a=p.beats[k]
      const x=Math.abs(a-target)<.05&&p.tempo[k]?.confidence>.2?lerp(target,a,.57):target
      times.push(x)
      weights.push(.29+.29*localProbability(e.beat,x,2))
    }
    i=u.via;k=u.k
  }
  return {times:times.reverse(),weights:weights.reverse()}
}
export function challenger(f:Features,p:Pulse,c:Choice,e:Evidence,policy:'raw'|'beam'|'conservative'='conservative'){
  const proposal=contest(f,p,c)
  if(!proposal||!c.guide)return
  const t=c.guide.times.filter(t=>t<f.duration)
  if(t.length<8)return
  const {times,weights}=policy==='raw'?{times:Array.from(t),weights:Array.from(t,t=>localProbability(e.beat,t,1))}:connect(f,e,p,t)
  if(policy==='conservative'){
    const flips=levelChanges(times)
    if(!proposal.stable||flips.length>proposal.a.changes)return
  }
  const strength=weights.map(w=>w*proposal.weight)
  return {p:pulseFromTimes(times,strength,f.duration),proposal}
}
