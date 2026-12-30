/** Bar-clock challenge. A regularly accented interval may support an
 * equally spaced subdivision even when the peak picker alternates between
 * short and long spacings. Infer the bar clock in seconds first. */
import { clamp, lerp } from '../math.ts'
import type { Choice } from './entrances.ts'
import type { Evidence } from './beat-model.ts'
import type { Features } from './features.ts'
import type { Meter, Bar } from './measure.ts'
import { indexAt, mean, percentile, peak } from './curves.ts'
import { localProbability, pulseFromTimes } from './tracker.ts'

const closest=(a:Float32Array,t:number)=>{
  const j=indexAt(a,t)
  return j+1<a.length&&Math.abs(a[j+1]-t)<Math.abs(t-a[j])?j+1:j
}
const group=(n:number)=>n===2||n===3?[n]:n===4?[2,2]:
  n%3===0?Array<number>(n/3).fill(3):[...Array<number>((n-(n%2?3:0))/2).fill(2),...(n%2?[3]:[])]

export function barClock(f:Features,c:Choice,e:Evidence){
  const g=c.guide,a=g?.downbeats,p=c.pulse
  if(!a||!g||a.length<9||g.times.length<12||c.decisions.some(d=>d.reason!=='unstable guide')||g.confidence<.74||p.pulseConfidence>.61)return
  const gap=a.slice(1).map((t,i)=>t-a[i])
  const med=percentile(gap,.5)
  if(med<.53||med>5.5||a.at(-1)!-a[0]<.81*f.duration)return
  const full=gap.map(x=>Number(Math.abs(Math.log(x/med))<.17))
  const stable=mean(full)
  if(stable<.85)return
  const aligned=mean(a.map(t=>Number(Math.abs(p.beats[closest(p.beats,t)]-t)<.066)))
  if(aligned>.88||aligned<.26)return
  // Only consent to a new phase if the existing path crosses *different*
  // sides of a bar over successive measures. A uniform half-beat slip is
  // a veto. The fractional part is measured against local interval length.
  const cells=Array.from(a,t=>{
    const k=closest(p.beats,t),d=p.beats[k+1]-p.beats[k]
    return (t-p.beats[k])/d
  })
  const spread=percentile(cells,.9)-percentile(cells,.1)
  if(spread<.32)return
  const trials=[]
  for(let n=2;n<=12;n++){
    const step=med/n
    if(step<.175||step>2.6)continue
    let on=0,net=0,contrast=0,hit=0,count=0,interior=0
    for(let i=0;i<gap.length;i++){
      if(!full[i])continue
      const d=gap[i]/n,w=clamp(.19*d,.027,.059)
      for(let j=0;j<n;j++){
        const t=a[i]+j*d,rest=t+.5*d
        const score=(u:number)=>.5*peak(f.onset,u,w,w)+.5*peak(f.flux,u,w,w)
        const h=score(t),posterior=localProbability(e.beat,t,2)
        contrast+=h-score(rest)
        on+=h;net+=posterior
        const x=g.times[closest(g.times,t)]
        hit+=Number(Math.abs(x-t)<Math.min(.075,d*.32));count++
        if(j)interior+=posterior
      }
    }
    const balance=2*hit/(count+g.times.length)
    // Resolve near ties with *independent* phase coverage of the
    // existing attack grid. Each old beat votes at most once.
    let explained=0,eligible=0
    for(const {time} of p.tempo){
      const k=indexAt(a,time)
      if(!full[k]||time<a[k])continue
      const x=(time-a[k])*n/gap[k]
      explained+=Number(Math.abs(Math.round(x)-x)<.22);eligible++
    }
    const acoustic=explained/Math.max(1,eligible)
    const evidence=.26*net/count+.25*balance+.19*on/count+.24*contrast/count+.23*acoustic
    trials.push({n,step,evidence,second:interior*n/((n-1)*count),on:on/count,balance,acoustic})
  }
  trials.sort((a,b)=>b.evidence-a.evidence)
  const result=trials[0]
  if(!result||result.second<.52||result.on<.09||result.balance<.69||result.evidence<.54||
    result.evidence-(trials[1]?.evidence??0)<.055)return
  const {n,step}=result
  const points:number[]=[],weight:number[]=[],bars:Bar[]=[]
  const meter:Meter={numerator:n,denominator:n>4||step<.295?8:4,pulses:n,groups:group(n),
    confidence:stable*clamp(result.evidence)}
  // Retain pickups, partial bars and rubato. Do not straighten uncovered
  // spans or extrapolate a complete bar after the last audible attack.
  function add(t:number){
    if(t<f.duration&&(!points.length||t>points.at(-1)!+.135)){
      points.push(t)
      weight.push(clamp(.35*meter.confidence+.65*localProbability(e.beat,t,1)))
    }
  }
  for(const t of g.times){if(t>=a[0]-.63*step)break;add(t)}
  for(let i=0;i<a.length;i++){
    const start=a[i],end=Math.min(f.duration,a[i+1]??(start+med))
    if(start>=f.duration)break
    const index=points.length
    add(start)
    if(points.length===index)return
    if(full[i]){
      for(let j=1;j<n;j++){
        const t=lerp(start,end,j/n),near=g.times[closest(g.times,t)]
        add(Math.abs(near-t)<.23*step?lerp(t,near,.29):t)
      }
    }else{
      for(let k=indexAt(g.times,start);k<g.times.length&&g.times[k]<end-.4*step;k++)
        if(g.times[k]>start+.5*step)add(g.times[k])
    }
    if(full[i]&&points.length!==index+n)return
    if(full[i]||i===a.length-1)bars.push({start,end,beat:index,meter})
  }
  for(let k=indexAt(g.times,points.at(-1)!);k<g.times.length;k++)add(g.times[k])
  const q=pulseFromTimes(points,weight,f.duration)
  const accent=q.beats.map((t,i)=>i<q.tempo.length?clamp(.3+.7*localProbability(e.bar,t,2)):0)
  return {p:q,m:{meter,bars,accent,downbeats:Float32Array.from(bars,b=>b.start)},trials}
}
