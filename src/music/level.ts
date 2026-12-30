import type { Decoded } from './tracker.ts'
import type { Pulse } from './pulse.ts'
import type { Evidence } from './beat-model.ts'
import { indexAt, percentile } from './curves.ts'

export interface TimingDecision {
  start:number
  end:number
  reason:'offbeat'|'unstable guide'|'subdivision'|'faster notes'|'missed pulse'|'acoustic pairs'|'weak acoustic grid'|'elastic attacks'|'accent cycle'|'bar subdivision'|'supported guide'|'anchored pairs'
  before?:number
  after?:number
  support?:number
}
type Sequence=Float32Array|number[]
const median=(x:number[])=>percentile(x,.5)
function interval(times:Sequence,a:number,b:number) {
  const d:number[]=[]
  for(let i=Math.max(0,a);i<Math.min(b,times.length-1);i++)d.push(times[i+1]-times[i])
  return median(d)
}
function closest(times:Float32Array,t:number) {
  const i=indexAt(times,t)
  return i+1<times.length&&Math.abs(t-times[i])>Math.abs(times[i+1]-t)?i+1:i
}

/** Compare sustained inter-onset intervals on either side of an edge.
 * Ignore individual omissions, displaced attacks and non-octave edits.
 * Several overlapping windows that see a change are one observation. */
export function levelChanges(times:Sequence){
  const events:{at:number;time:number;left:number;right:number;cost:number}[]=[]
  const n=6
  for(let i=n;i+n<times.length;i++){
    const left=interval(times,i-n,i),right=interval(times,i,i+n)
    if(!(left>0&&right>0)||Math.abs(Math.abs(Math.log(left/right))-Math.LN2)>.135)continue
    let cost=0,cleanL=0,cleanR=0
    for(let j=i-n;j<i+n;j++){
      const delta=Math.abs(Math.log((times[j+1]-times[j])/(j<i?left:right)))
      if(delta<.19){if(j<i)cleanL++;else cleanR++}
      cost+=Math.min(.5,delta)
    }
    if(Math.min(cleanL,cleanR)<4||cost>1.92)continue
    const event={at:i,time:times[i],left,right,cost}
    const last=events.at(-1)
    if(!last||i-last.at>=n)events.push(event)
    else if(last.cost>cost)events[events.length-1]=event
  }
  return events
}

/** A neural tracker can stay extremely confident while switching from
 * the beat to the intervening notes of the same stable acoustic pulse.
 * Test phase only after showing that the two local rates are alike. */
export function compareClocks(p:Pulse,g:Decoded,e:Evidence,duration:number){
  const a=p.beats.subarray(0,p.tempo.length),b=g.times
  const changes=levelChanges(a),neuralChanges=levelChanges(b)
  const unstable=neuralChanges.length>changes.length
  const decisions:TimingDecision[]=[]
  if(unstable)decisions.push({reason:'unstable guide',start:0,end:duration,before:changes.length,after:neuralChanges.length})
  const slip=new Uint8Array(a.length)
  if(p.pulseConfidence>.16)for(let i=0;i<a.length;i++){
    const t=a[i],j=closest(b,t),d=p.beats[i+1]-t
    const relative=Math.abs(t-b[j])/d
    if(relative<.32||relative>.68)continue
    const period=interval(b,j-3,j+3)
    const span=interval(a,i-3,i+3)
    if(Math.abs(Math.log(period/span))<.145&&Math.abs(Math.log(d/span))<.22)slip[i]=1
  }
  const reject=new Uint8Array(a.length)
  for(let i=0;i<slip.length;i++){
    let count=0
    for(let j=Math.max(0,i-3);j<=Math.min(i+3,slip.length-1);j++)count+=slip[j]
    if(count>=5)for(let j=Math.max(0,i-2);j<=Math.min(i+2,slip.length-1);j++)reject[j]=1
  }
  let veto=false
  for(let i=0;i<reject.length;i++)if(reject[i]){
    const start=Math.max(0,i?(a[i]+a[i-1])*.5:0)
    while(i+1<reject.length&&reject[i+1])i++
    const end=i===a.length-1?duration:(a[i]+a[i+1])*.5
    decisions.push({reason:'offbeat',start,end})
    veto=true
  }
  // Suppress displaced bar votes as well as tempo corrections. Keep the
  // raw model output unchanged for the inspector and reproducible analysis.
  let meterEvidence=e
  if(veto){
    const bar=e.bar.slice()
    for(const d of decisions)if(d.reason==='offbeat')bar.fill(-20,Math.floor(d.start*50),Math.ceil(d.end*50))
    meterEvidence={beat:e.beat,bar}
  }
  return {a,changes,neuralChanges,unstable,decisions,reject,veto,meterEvidence}
}
export type ClockComparison=ReturnType<typeof compareClocks>
