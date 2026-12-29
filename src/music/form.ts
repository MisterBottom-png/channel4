import { clamp } from '../math.ts'
import { SPECTRA_PER_SECOND } from '../spectrum.ts'
import { mean, peak, percentile } from './curves.ts'
import { atStrip, difference, type Context } from './context.ts'
import type { Features } from './features.ts'
import type { Measures } from './measure.ts'
import { recurrence } from './recurrence.ts'

/** Find a plausible repetition period in whole bars by folding the observed
 * novelty onto each candidate cycle. This is a soft prior: enough independent
 * changes have to agree. A meter change or unmetered passage can abstain. */
export function form(f:Features,c:Context,m:Measures){
  const r=recurrence(f.chroma,SPECTRA_PER_SECOND)
  const {bars}=m
  const n=bars.length
  const barScores=bars.map(({start:t})=>{
    if(t<1.6||f.duration-t<2)return 0
    const novelty=atStrip(c.novelty,t)
    const broad=difference(c.summary(t-6,t),c.summary(t,t+6))
    const gesture=.47*atStrip(c.cadence,t)+.53*Math.max(atStrip(c.boost,t),atStrip(c.resolution,t))
    const accent=.28*peak(f.onset,t)+.72
    return (.53*novelty+.32*broad+.21*r.at(t)+.24*gesture)*accent
  })
  const floor=percentile(barScores,.46),high=percentile(barScores,.9)
  const z=barScores.map(x=>clamp((x-floor)/Math.max(.18,high-floor),-.48,1.52))
  let best=0,period=0,phase=0
  const quality=mean(bars.map(x=>x.meter.confidence))
  if(quality>.25&&n>=7&&high>.29){
    const sec=f.duration/n
    for(let d=2;d<=Math.min(18,n/2.5);d++){
      if(d*sec<5||d*sec>24)continue
      for(let a=0;a<d;a++){
        let total=0,strong=0,count=0
        for(let i=a;i<n;i+=d){
          if(bars[i].start<1.8||f.duration-bars[i].start<2.1)continue
          const v=z[i]
          const near=Math.max(z[i-1]??0,z[i+1]??0)
          const strength=.65*v+.35*Math.max(v,near)
          total+=strength
          if(strength>.32)strong++
          count++
        }
        if(count<2||strong<2)continue
        const base=(total/count+.34*strong/count)*Math.min(1,Math.sqrt(count/3))
        const cost=base+.14*Number(a===0)-.16*Math.abs(Math.log(d*sec/11))
        if(cost>best){best=cost;period=d;phase=a}
      }
    }
  }
  const reliability=clamp((best-.72)*1.46)*clamp(quality*1.72)
  const accents=bars.flatMap((b,i)=>{
    if(!period||!reliability||i%period!==phase)return []
    return [{time:b.start,index:i,level:z[i],score:barScores[i],span:b.end-b.start}]
  })
  return {period,phase,reliability,accents,similarity:r.at}
}
export type Form=ReturnType<typeof form>
