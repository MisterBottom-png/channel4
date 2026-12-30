/** Rejected alternate lengths and phases. Isolated so that these
 * ablations never enter the player bundle. */
import { clamp } from '../../../src/math.ts'
import type { Evidence } from '../../../src/music/beat-model.ts'
import type { Features } from '../../../src/music/features.ts'
import type { Pulse } from '../../../src/music/pulse.ts'
import type { Measures, Meter, Bar } from '../../../src/music/measure.ts'
import { average, cosine, mean, peak } from '../../../src/music/curves.ts'
import { localProbability } from '../../../src/music/tracker.ts'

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
