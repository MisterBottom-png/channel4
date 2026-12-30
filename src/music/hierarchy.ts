/** Bar-clock challenge. A regularly accented interval may support an
 * equally spaced subdivision even when the peak picker alternates between
 * short and long spacings. Infer the bar clock in seconds first. */
import { clamp, lerp } from '../math.ts'
import type { Choice } from './entrances.ts'
import type { Evidence } from './beat-model.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Measures, Meter, Bar } from './measure.ts'
import { average, cosine, indexAt, mean, percentile, peak } from './curves.ts'
import { localProbability, pulseFromTimes } from './tracker.ts'

const closest=(a:Float32Array,t:number)=>{
  const j=indexAt(a,t)
  return j+1<a.length&&Math.abs(a[j+1]-t)<Math.abs(t-a[j])?j+1:j
}
const group=(n:number)=>n===2||n===3?[n]:n===4?[2,2]:
  n%3===0?Array<number>(n/3).fill(3):[...Array<number>((n-(n%2?3:0))/2).fill(2),...(n%2?[3]:[])]

export function barClock(f:Features,c:Choice,e:Evidence){
  const g=c.guide,a=g?.downbeats,p=c.pulse
  if(!a||!g||a.length<9||g.confidence<.74||p.pulseConfidence>.61)return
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
    if(full[i]||i===a.length-1)bars.push({start,end,beat:index,meter})
  }
  for(let k=indexAt(g.times,points.at(-1)!);k<g.times.length;k++)add(g.times[k])
  const q=pulseFromTimes(points,weight,f.duration)
  const accent=q.beats.map((t,i)=>i<q.tempo.length?clamp(.3+.7*localProbability(e.bar,t,2)):0)
  return {p:q,m:{meter,bars,accent,downbeats:Float32Array.from(bars,b=>b.start)},trials}
}

/** Compare hypotheses on the selected clock. Each repeated accent is
 * observed in a short onset window and between adjacent sustained notes.
 * Low/high energy, harmonic change, and neural accent are separate groups.
 * The proposal must generalize to alternating blocks of cycles. */
function accentAt(f:Features,p:Pulse,e:Evidence,i:number){
  const t=p.beats[i],d=clamp(60/p.tempo[i].bpm,.24,1.3)
  function color(x:number,y:number){
    const c=new Float32Array(12)
    const a=clamp(Math.round((t+d*x)*25),0,f.chroma.length/12)
    const b=clamp(Math.round((t+d*y)*25),0,f.chroma.length/12)
    for(let j=a;j<b;j++)for(let k=0;k<12;k++)c[k]+=f.chroma[j*12+k]
    return c
  }
  const tone=1-cosine(color(-.76,-.07),color(.08,.75))
  const bass=average(f.bass,t,t+.37*d)-average(f.bass,t-.43*d,t)
  const rise=average(f.loudness,t,t+.37*d)-average(f.loudness,t-.43*d,t)
  const attack=.52*peak(f.onset,t,.05,.06)+.48*peak(f.flux,t,.065,.065)
  const neural=localProbability(e.bar,t,3)
  const harmony=1-cosine(color(-1.75,-.12),color(.13,1.74))
  return [tone+.5*harmony,bass+.4*rise,attack,neural]
}
function zscores(rows:number[][]){
  const cols=rows[0].length
  for(let j=0;j<cols;j++){
    const v=rows.map(k=>k[j])
    const m=mean(v)
    const scale=Math.max(.083,Math.sqrt(mean(v.map(x=>(x-m)**2))))
    for(const a of rows)a[j]=clamp((a[j]-m)/scale,-2.5,2.5)
  }
}
function phase(rows:number[][],n:number){
  const count=rows[0].length
  const blocks=Array.from({length:2},()=>Array.from({length:n},()=>({sum:new Float32Array(count),count:0})))
  for(let i=0;i<rows.length;i++){
    const cell=blocks[Math.floor(i/(3*n))%2][i%n]
    cell.count++
    for(let j=0;j<count;j++)cell.sum[j]+=rows[i][j]
  }
  for(const bins of blocks)for(const {sum,count} of bins){
    for(let i=0;i<sum.length;i++)sum[i]/=Math.max(1,count)
  }
  const best=Array.from({length:n},(_,k)=>{
    const groups=blocks.map(b=>b[k].sum)
    const fused=groups.map(([tone,bass,attack,neural])=>.29*tone+.21*bass+.16*attack+.34*neural)
    const support=mean(fused)-.25*Math.abs(fused[0]-fused[1])
    return {k,support,fused,weights:Array.from(groups[0],(v,i)=>(v+groups[1][i])*.5)}
  }).sort((a,b)=>b.support-a.support)
  return best
}

export function accentHierarchy(f:Features,p:Pulse,m:Measures,e:Evidence){
  const old=m.meter
  if(!old||m.bars.length<10||!Number.isInteger(old.pulses)||p.tempo.length<36)return
  if(mean(m.bars.map(b=>Number(b.meter.pulses===old.pulses)))<.7)return
  const period=60/p.bpm
  const rows=p.tempo.map((_,i)=>accentAt(f,p,e,i))
  zscores(rows)
  const fits=[]
  for(const n of [old.pulses,old.pulses*2,old.pulses*3]){
    if(n>12||rows.length/n<7||n*period>6)continue
    const ranked=phase(rows,n)
    const first=ranked[0],runner=ranked[1]
    const extra=n===old.pulses?0:Math.min(...Array.from({length:n/old.pulses-1},(_,i)=>
      first.support-ranked.find(r=>r.k===(first.k+old.pulses*(i+1))%n)!.support))
    const quality=first.support-.03*n+.21*Math.min(...first.fused)
    fits.push({n,...first,margin:runner?first.support-runner.support:0,extra,quality})
  }
  return fits.sort((a,b)=>b.quality-a.quality)
}
export function regularBars(f:Features,p:Pulse,m:Measures,n:number,k:number,strength:number):Measures{
  const bars:Bar[]=[]
  const old=m.meter!
  const factor=n/old.pulses
  const meter:Meter={pulses:n,numerator:old.numerator*factor,denominator:old.denominator,
    groups:factor===1?old.groups:Array.from({length:factor},()=>old.groups).flat(),
    confidence:clamp(strength)}
  for(let i=k;i<p.tempo.length;i+=n){
    const start=p.beats[i],end=Math.min(f.duration,p.beats[i+n])
    if(start<end)bars.push({start,end,beat:i,meter})
  }
  return {meter,accent:m.accent,bars,downbeats:Float32Array.from(bars,b=>b.start)}
}
