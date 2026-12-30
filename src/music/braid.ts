/** Measure agreement between an elastic accompaniment and a lower pulse.
 * Unlike a single missing beat, a phrase dominated by subdivisions might
 * contain many attacks between two successive neural peaks. Keep one
 * continuous, slower level only with repeated independent support. */
import type { Measures } from './measure.ts'
import type { Choice } from './entrances.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Evidence } from './beat-model.ts'
import { clamp, lerp } from '../math.ts'
import { indexAt, mean, peak, percentile } from './curves.ts'
import { levelChanges } from './level.ts'
import { localProbability, pulseFromTimes } from './tracker.ts'

export function braid(f:Features,p:Pulse,c:Choice,e:Evidence,policy='paired'){
  const g=c.guide
  if(!g||c.path==='neural'||g.times.length<18||g.confidence<.78||g.coverage<.55||g.quality<.44||
      Math.abs(Math.log(p.bpm*g.interval/120))>.14||c.decisions.some(d=>d.reason!=='unstable guide'))return
  const a=p.beats.subarray(0,p.tempo.length),t=g.times
  const gap=a.slice(1).map((u,i)=>u-a[i])
  if(!p.pulseConfidence||a.length<24||percentile(gap,.85)/percentile(gap,.15)>1.38)return
  type Cell={time:number;weight:number;period:number;near:number;bar:number;attack:number;score:number;parent:number}
  const chain:Cell[]=[]
  for(let i=0;i<a.length;i++){
    const u=a[i]
    const j=indexAt(t,u+.08)
    const dt=t[j]-u
    const near=Math.abs(dt)<.08?localProbability(e.beat,t[j],1):0
    const bar=localProbability(e.bar,u,3)
    const attack=.6*peak(f.onset,u,.034,.052)+.4*peak(f.flux,u,.04,.05)
    const period=lerp(2*percentile(gap.subarray(Math.max(0,i-6),i+6),.5),g.interval,.23)
    const time=u+.74*near*dt
    const weight=clamp(.24*p.tempo[i].confidence+.49*near+.1*bar+.17*attack)
    chain.push({time,weight,period,near,bar,attack,score:-Infinity,parent:-1})
  }
  if(chain.length<22)return
  let winner=-1
  for(const [i,v] of chain.entries()){
    if(i<2)v.score=0
    for(let j=i-1;j>=0&&j+4>=i;j--){
      const u=chain[j]
      const ratio=(v.time-u.time)/((v.period+u.period)*.5)
      if(ratio>1.8||ratio<.47)continue
      const value=u.score-5.3*Math.log(ratio)**2
      if(value>v.score){v.score=value;v.parent=j}
    }
    v.score+=v.near+.62*v.bar+.22*v.attack-.51
    if(i+2>=chain.length&&(winner<0||v.score>chain[winner].score))winner=i
  }
  if(winner<0||!Number.isFinite(chain[winner].score))return
  const main:Cell[]=[],echo:Cell[]=[]
  for(let i=chain.length-1;i>=0;i--){
    if(i===winner){main.push(chain[i]);winner=chain[i].parent}
    else echo.push(chain[i])
  }
  main.reverse()
  const seconds=main.map(v=>v.time)
  const confirmed=mean(main.map(v=>v.near)),opposite=mean(echo.map(v=>v.near))
  const attacks=mean(main.map(v=>v.attack))/Math.max(.001,mean(echo.map(v=>v.attack)))
  const balance=2*main.filter(v=>v.near>0).length/(t.length+main.length)
  const bar=mean(main.map(v=>v.bar))-mean(echo.map(v=>v.bar))
  const spans=Array.from({length:3},(_,k)=>mean(main.slice(Math.floor(k*main.length/3),Math.floor((k+1)*main.length/3)).map(v=>v.near)))
  if(levelChanges(seconds).length||confirmed<.46||confirmed-opposite<.26||attacks<.91||
    Math.min(...spans)<.29||balance<.59||bar<.04)return
  const proposal={confirmed,opposite,attacks,balance,bar,spans}
  if(policy==='direct')return {proposal,p:pulseFromTimes([...t],Array.from(t,x=>localProbability(e.beat,x,1)),f.duration)}
  return {proposal,p:pulseFromTimes(seconds,main.map(v=>v.weight),f.duration)}
}


/** A supported bar can agree in seconds under two different pulse
 * counts. A slower reading that reproduces a strict subset of the old
 * boundaries is not new evidence for a new time signature. */
export function pairedBars(p:Pulse,fine:Measures,coarse:Measures){
  if(!fine.meter||!coarse.meter||coarse.bars.length<6||coarse.bars.length>=fine.bars.length||
    fine.meter.pulses!==coarse.meter.pulses*2)return coarse
  const contains=(a:Float32Array,t:number)=>Math.abs(a[indexAt(a,t+.07)]-t)<=.071
  const shared=coarse.bars.filter(b=>contains(fine.downbeats,b.start)).length
  const aligned=fine.bars.filter(b=>contains(p.beats,b.start)).length
  if(shared<.9*coarse.bars.length||aligned<.9*fine.bars.length)return coarse
  const meter={...fine.meter,pulses:fine.meter.pulses/2}
  const audible=p.beats.subarray(0,p.tempo.length)
  const bars=fine.bars.filter(b=>contains(audible,b.start)&&b.meter.pulses>=2).map(b=>{
    // Meter is independent evidence. Moving a supported bar to the new
    // beat shifts its actual acoustic time. Record its fractional position.
    const i=indexAt(p.beats,b.start)
    const beat=i+clamp((b.start-p.beats[i])/(p.beats[i+1]-p.beats[i]))
    return {...b,beat,meter:{...b.meter,pulses:b.meter.pulses/2}}
  })
  for(let i=0;i<bars.length;i++){
    const b=bars[i]
    if(i+1<bars.length)b.end=Math.min(bars[i+1].start,b.end)
    if(b.end<=b.start)return coarse
  }
  return {...coarse,bars,meter,downbeats:Float32Array.from(bars,b=>b.start)}
}
