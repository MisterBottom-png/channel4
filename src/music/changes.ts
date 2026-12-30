/** Multi-scale arrangement evidence on real time and trusted musical
 * intervals. All trajectories are dimensionless at 5 Hz, center 0 s.
 * A quiet passage can have strong identity and soft timing. */
import { clamp, lerp, smooth } from '../math.ts'
import { blur, indexAt, percentile } from './curves.ts'
import { lockAt, type Timing } from './timing.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Measures } from './measure.ts'
import type { Layers } from './layers.ts'
import type { Rest } from './entrances.ts'
import { run } from './pass.ts'

export const SCENE_HZ=5
export interface Pool {
  start:number;end:number;clock:'time'|'pulse'|'bar'
  support:number;texture:number;low:number;line:number;drive:number
}
export function local(a:Float32Array,time:number,rate=SCENE_HZ){
  const u=clamp(time*rate,0,a.length-1)
  const i=Math.floor(u)
  return lerp(a[i],a[Math.min(i+1,a.length-1)],u-i)
}
export function portion(a:Float32Array,from:number,to:number,rate=SCENE_HZ){
  const start=clamp(Math.round(from*rate),0,a.length-1),end=clamp(Math.round(to*rate),start+1,a.length)
  let sum=0
  for(let i=start;i<end;i++)sum+=a[i]
  return sum/(end-start)
}
function down(a:Float32Array,n:number,ratio:number,absolute=false){
  const mid=ratio>>1
  return Float32Array.from({length:n},(_,i)=>{
    const start=clamp(i*ratio-mid,0,a.length-1)
    const stop=Math.min(a.length,i*ratio+ratio-mid)
    let v=0
    for(let k=start;k<stop;k++)v+=absolute?Math.abs(a[k]):a[k]
    return v/Math.max(1,stop-start)
  })
}
function prefixes(a:Float32Array){
  const sum=new Float64Array(a.length+1)
  for(let i=0;i<a.length;i++)sum[i+1]=sum[i]+a[i]
  return (a:number,b:number)=>{
    const l=clamp(a,0,sum.length-2),r=clamp(b,l+1,sum.length-1)
    return (sum[r]-sum[l])/(r-l)
  }
}
function differentiate(curves:Float32Array[],gains:number[],radius:number[]){
  const channels=curves.map(prefixes)
  const strength=new Float32Array(curves[0].length)
  for(let i=1;i<strength.length;i++){
    let total=0
    for(let s=0;s<radius.length;s++){
      const w=radius[s],support=clamp(Math.min(i,strength.length-i)/(w*.73))
      let value=0
      for(let j=0;j<channels.length;j++){
        const span=channels[j]
        value+=Math.abs(span(i-w,i)-span(i,i+w))*gains[j]
      }
      total+=support*clamp(value)*(s===0?.19:s===1?.46:.35)
    }
    strength[i]=total
  }
  return strength
}
/** Register trust once for a whole unit. A gap at any interior sample
 * disqualifies a clock interval. An unsupported nominal grid supplies no
 * pool boundary. Time windows fill holes, including split measures. */
export function pooling(p:Pulse,m:Measures,timing:Timing,duration:number){
  const grid:{start:number;end:number;clock:Pool['clock'];support:number}[]=[]
  function trust(start:number,end:number){
    let w=Math.min(lockAt(timing,start),lockAt(timing,end))
    for(let t=start+.07;t<end;t+=.07)w=Math.min(w,lockAt(timing,t))
    return w
  }
  for(const {start,end,meter} of m.bars){
    if(start<0||end>duration||end-start<.6||end-start>6||meter.confidence<.45||trust(start,end)<.77)continue
    grid.push({start,end,clock:'bar',support:meter.confidence})
  }
  for(let i=0,bar=0;i+1<p.tempo.length;i++){
    const {time:start,confidence}=p.tempo[i],end=p.tempo[i+1].time
    while(bar<grid.length&&grid[bar].clock==='bar'&&grid[bar].end<=start+.001)bar++
    if(grid[bar]?.clock==='bar'&&grid[bar].start<end-.001)continue
    if(start<0||end>duration||end-start<.16||end-start>2.31||confidence<.29||trust(start,end)<.46)continue
    grid.push({start,end,clock:'pulse',support:confidence})
  }
  const spans:typeof grid=[]
  let cursor=0
  function fill(end:number){
    while(end-cursor>.0001){
      const stop=cursor+Math.min(.8,end-cursor)
      spans.push({start:cursor,end:stop,clock:'time',support:0})
      cursor=stop
    }
  }
  for(const item of grid.sort((a,b)=>a.start-b.start)){
    if(item.start<cursor-.002)continue
    fill(item.start)
    spans.push({...item,start:cursor})
    cursor=item.end
  }
  fill(duration)
  return spans
}
const blend=(a:Float32Array,b:Float32Array,factor:number)=>a.map((v,i)=>lerp(v,b[i],factor))
export function* changeSteps(f:Features,p:Pulse,m:Measures,timing:Timing,l:Layers,rests:Rest[]){
  const n=l.chords.change.length
  const loud=down(f.loudness,n,20),weight=down(f.energy,n,20),low=down(f.bass,n,20)
  const color=down(f.centroid,n,20),grain=down(f.roughness,n,20)
  const impact=new Float32Array(n),strike=impact.slice(),tick=impact.slice(),rate=impact.slice()
  const lead=down(l.leadActivity.sustain,n,5),bass=down(l.bassActivity.sustain,n,5)
  const tonal=down(l.tonal,n,5),steady=down(l.steady,n,5),residual=down(l.residual,n,5)
  const motion=down(l.lead.direction,n,5,true),rival=down(l.rival.presence,n,5)
  for(const hit of l.transients){
    const i=Math.min(n-1,Math.round(hit.peak*SCENE_HZ))
    const col=hit.kind==='impact'?impact:hit.kind==='strike'?strike:tick
    col[i]=clamp(col[i]+hit.evidence*(.33+.67*hit.strength))
  }
  for(let i=1;i<f.onset.length-1;i++){
    const v=f.onset[i],k=Math.min(n-1,Math.round(i/20))
    if(v>.18&&v>=f.onset[i-1]&&v>f.onset[i+1])rate[k]+=Math.min(.58,Math.sqrt(v)*.52)
  }
  yield .08
  const scales=[4,13,31]
  const timbre=differentiate([color,grain,steady,residual],[1.45,.58,.64,.65],scales)
  const rhythm=differentiate([rate,impact,strike,tick],[.87,.69,.58,.56],scales)
  const pitch=differentiate([motion,rival,tonal],[.71,.78,.62],scales)
  const activity=differentiate([lead,bass,down(l.percussive,n,5)],[.94,1.08,.88],scales)
  const harmonic=blur(l.chords.change,1)
  const density=blur(rate.map((v,i)=>clamp(.65*v+.32*impact[i]+.21*strike[i]+.14*tick[i])),2)
  const drive=blend(weight,density,.44)
  const line=blend(lead,down(l.leadLevel,n,5),.31)
  const current=blend(bass,down(l.bassLevel,n,5),.46)
  const bassFlow=blend(current,low,.41)
  const texture=timbre.map((v,i)=>clamp(.83*v+.74*activity[i]+.68*rhythm[i]+.55*pitch[i]))
  yield .32
  const pools:Pool[]=pooling(p,m,timing,f.duration).map(span=>{
    const avg=(a:Float32Array)=>portion(a,span.start,span.end)
    return {...span,texture:avg(texture),low:avg(bassFlow),line:avg(line),drive:avg(drive)}
  })
  // Novelty contributed by an adjacent unit must agree with local change.
  // Never extrapolate it across a switch to unsupported time.
  const neighbors=new Float32Array(n),origin=Float32Array.from(pools,x=>x.start)
  for(let i=1;i<pools.length;i++){
    const a=pools[i-1],b=pools[i]
    if(a.clock!==b.clock||a.end-a.start<.15||b.end-b.start<.15)continue
    const diff=Math.abs(a.line-b.line)+Math.abs(a.low-b.low)+.68*Math.abs(a.drive-b.drive)
    const j=Math.round(b.start*SCENE_HZ)
    for(let k=Math.max(0,j-2);k<=Math.min(n-1,j+2);k++)neighbors[k]=Math.max(neighbors[k],clamp(.85*diff)*(1-Math.abs(j-k)*.28))
  }
  const novelty=texture.map((s,i)=>clamp(.80*s+.27*harmonic[i]+.22*neighbors[i]*smooth(.08,.38,s)))
  const clock=(t:number)=>pools[indexAt(origin,t)]?.clock??'time'
  yield .4
  // Local dynamic contrast without dividing quiet backgrounds by zero.
  const range=Math.max(.24,percentile(weight,.9)-percentile(weight,.1))
  const intensity=prefixes(weight),sub=prefixes(low),attack=prefixes(density),tone=prefixes(line)
  const level=[low,down(f.mids,n,20),down(f.sparkle,n,20)].map(prefixes)
  // Compare spectral balance in a longer window on each side. Global or
  // local gain also changes every onset threshold. Never let a change in
  // threshold-crossing count alone masquerade as an orchestration change.
  function commonGain(i:number){
    let lo=Infinity,hi=-Infinity
    for(const lane of level){
      const a=lane(i-18,i-2),b=lane(i+2,i+18)
      if(Math.min(a,b)<.022)return 0
      const d=Math.log(b/a)
      lo=Math.min(lo,d)
      hi=Math.max(hi,d)
    }
    const ratio=lo>0?lo:hi<0?-hi:0
    return smooth(.14,.46,ratio)*(1-smooth(.11,.38,hi-lo))
  }
  const empty=()=>new Float32Array(n)
  const ramp=empty(),held=empty(),release=empty(),interruption=empty(),recovery=empty()
  const expectation=empty(),arrival=empty(),gain=empty(),quiet=empty()
  for(let i=0;i<n;i++){
    if(i%256===0)yield .41+.4*i/n
    const t=i/SCENE_HZ
    const long=intensity(i-28,i-12),close=intensity(i-9,i-1),next=intensity(i+1,i+12)
    const approach=attack(i-10,i)-attack(i-30,i-12)
    const swell=(close-long)/range
    const cut=(close-intensity(i+1,i+7))/range
    const steep=(next-intensity(i-13,i-1))/range
    const under=sub(i+1,i+14)-sub(i-14,i-1)
    const foot=attack(i+1,i+12)-attack(i-10,i)
    const cadence=tone(i-9,i)-tone(i,i+7)
    const gap=intensity(i-4,i)
    const support=smooth(0,2.4,t)*smooth(0,2.3,f.duration-t)
    const contrast=texture[i]
    // A gain step may increase RMS and all three frequency bands in
    // unison. Reward a changed balance, activity or timing instead.
    const balance=commonGain(i)
    const detail=.90*timbre[i]+.67*activity[i]+.52*pitch[i]+.41*harmonic[i]
    const persistent=smooth(.095,.33,detail)
    const textureShift=smooth(.065,.35,contrast+.19*Math.max(0,foot))
    gain[i]=Math.max((1-textureShift)*smooth(.18,.62,Math.abs(steep)),balance*(1-persistent))
    const shaped=textureShift*(1-gain[i])
    ramp[i]=clamp(.54*smooth(.018,.75,swell)+.64*smooth(.035,.32,approach)+.28*novelty[i])*smooth(.36,4.7,t)
    interruption[i]=clamp(smooth(.12,.77,cut)*(.44+.56*smooth(.06,.32,close))*(1-smooth(.03,.32,intensity(i+1,i+4))))
    release[i]=clamp(.60*smooth(.05,.70,cut)+.33*smooth(.05,.44,cadence)+.21*harmonic[i]+.35*interruption[i])
    const rebound=clamp((next-gap)/range)
    recovery[i]=smooth(.14,.66,rebound)*smooth(.04,.31,next)*(.4+.6*shaped)
    quiet[i]=1-smooth(.025,.31,.52*weight[i]+.48*loud[i])
    const surge=clamp(.53*smooth(.04,.62,steep)+.41*smooth(.045,.38,under)+.30*smooth(.012,.29,foot))
    // Require a sustainable landing after the hit. One loud strike
    // followed by silence must not create a target.
    const follow=smooth(.08,.35,intensity(i+3,i+13))*.62+.38*smooth(.04,.24,sub(i+2,i+13))
    arrival[i]=support*follow*shaped*clamp(.81*surge+.32*recovery[i]+.23*novelty[i])
  }
  for(const rest of rests){
    const a=Math.round(rest.start*SCENE_HZ),b=Math.min(n-1,Math.round(rest.end*SCENE_HZ))
    const silence=rest.reason==='silence'
    if(a>0&&a<n){
      interruption[a]=Math.max(interruption[a],silence?1:.36)
      release[a]=Math.max(release[a],silence?.83:.44)
    }
    for(let j=a+1;j<b-1;j++){
      arrival[j]=0
      if(silence)quiet[j]=1
    }
    if(f.duration-rest.end>2.38&&rest.start>1.3&&silence){
      recovery[b]=Math.max(recovery[b],smooth(.06,.31,intensity(b+1,b+12)))
      const heft=smooth(.09,.34,sub(b+1,b+12))*smooth(.08,.33,intensity(b+2,b+14))
      arrival[b]=Math.max(arrival[b],heft*(.61+.39*smooth(.035,.16,attack(b,b+11))))
    }
  }
  yield .82
  let charge=0
  for(let i=0;i<n;i++){
    charge=Math.max(ramp[i],charge*.957*(1-.64*release[i])*(1-.51*arrival[i]))
    held[i]=charge
    expectation[i]=Math.max(expectation[i],.51*ramp[i]+.49*charge)
    // An approaching event moves its anticipation backwards. A rise
    // with no payoff remains a rise and cannot commission a launch.
    if(arrival[i]<.36)continue
    const delay=clock(i/SCENE_HZ)==='bar'?18:15
    for(let j=Math.max(0,i-delay);j<i;j++){
      expectation[j]=Math.max(expectation[j],arrival[i]*smooth(i-delay,i,j))
    }
  }
  return {hz:SCENE_HZ,origin:0,pools,texture,timbre,rhythm,pitch,activity,harmonic,novelty,drive,
    current,line,bassFlow,density,quiet,ramp,held,expectation,release,interruption,recovery,arrival,gain}
}
export function changes(...params:Parameters<typeof changeSteps>){return run(changeSteps(...params))}
export type Changes=ReturnType<typeof changes>
