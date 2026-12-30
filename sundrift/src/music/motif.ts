/** A return has to repeat a *sequence*, not just its loudness, key,
 * beat rate or dominant pitch. Aggregate coarse normalized profiles,
 * retrieve a short list and align only those. Inputs may also be
 * authorized chroma-only observations without a voice or pulse clock. */
import { clamp, smooth } from '../math.ts'

export interface Fragment {
  start:number
  end:number
  origin:'section'|'phrase'|'clock'|'time'
}
export interface ReturnLink {
  start:number;end:number;prior:number;priorEnd:number
  shift:number;shiftSupport:number;similarity:number
  support:number;change:number;stretch:number;aligned:number
  evidence:'chroma'|'chroma and line';origin:Fragment['origin']
}
export interface MotifInput {
  /** [time][pitch class], with relative energies. No absolute notes. */
  profile:Float32Array;hz:number;duration:number
  strength?:Float32Array
  /** Optional independently tracked, signed direction, same rate. */
  motion?:Float32Array
}
const N=24,DIM=12
interface Print {
  unit:Fragment
  duration:number;values:Float32Array;coarse:Float32Array
  trend:Float32Array;movement:number;activity:number;variation:number
  key:number
}
function norm(a:Float32Array,lo:number){
  let sum=0,power=0
  for(let k=lo;k<lo+DIM;k++)sum+=a[k]
  for(let k=lo;k<lo+DIM;k++){
    a[k]-=sum/DIM
    power+=a[k]*a[k]
  }
  const w=1/Math.sqrt(power+1e-8)
  for(let k=lo;k<lo+DIM;k++)a[k]*=w
  return power
}
function sim(a:Float32Array,i:number,b:Float32Array,j:number,shift:number){
  let x=0
  for(let k=0;k<DIM;k++)x+=a[DIM*i+k]*b[DIM*j+(k+shift)%DIM]
  return clamp(x,-1,1)
}
function token(x:MotifInput,unit:Fragment):Print|undefined{
  const {start,end}=unit,duration=end-start
  if(duration<3.36||end>x.duration+.01)return
  const frames=x.profile.length/DIM
  const values=new Float32Array(N*DIM),coarse=new Float32Array(4*DIM)
  const trend=new Float32Array(N),sounding=new Uint8Array(N)
  let pairs=0
  let amount=0,activity=0,variation=0,key=0
  const widths=duration*x.hz/N
  for(let i=0;i<N;i++){
    const t=start*x.hz+widths*(i+.5)
    const a=clamp(Math.round(t-widths*.58),0,frames-1)
    const b=clamp(Math.round(t+widths*.58),a+1,frames)
    let w=0
    for(let j=a;j<b;j++){
      w+=x.strength?x.strength[j]:1
      if(x.motion)trend[i]+=x.motion[j]/(b-a)
      for(let k=0;k<DIM;k++)values[i*DIM+k]+=x.profile[j*DIM+k]/(b-a)
    }
    const power=norm(values,i*DIM)
    sounding[i]=Number(power>1e-6&&w/(b-a)>.09)
    activity+=clamp(w/(b-a))*sounding[i]
    for(let k=0;k<DIM;k++)coarse[Math.floor(i/6)*DIM+k]+=values[i*DIM+k]
    amount+=Math.abs(trend[i])
    if(i>2&&sounding[i]&&sounding[i-3]){
      variation+=clamp(1-sim(values,i,values,i-3,0))
      pairs++
    }
  }
  for(let i=0;i<4;i++){
    norm(coarse,i*DIM)
    if(i){
      const diff=sim(coarse,i-1,coarse,i,0)
      key=key*4+clamp(Math.floor((1.08-diff)*2.5),0,3)
    }
  }
  if(pairs<9||activity/N<.19||variation/pairs<.105)return
  return {unit,duration,values,coarse,trend,movement:amount/N,activity:activity/N,variation:variation/pairs,key}
}
function rough(a:Print,b:Print){
  let top=-2,next=-2,shift=0
  for(let k=0;k<12;k++){
    let score=0
    for(let i=0;i<4;i++)score+=sim(a.coarse,i,b.coarse,i,k)*(i===3?.16:.28)
    if(score>top){next=top;top=score;shift=k}
    else next=Math.max(next,score)
  }
  return {prior:a,score:top,shift,margin:top-next}
}
/** A band of five matches per position. Limit elastic steps to two
 * frames and charge for each one. Trim a changed cadence at a cost.
 * Require agreement at the entrance and through the body of the phrase. */
function align(x:ReturnType<typeof rough>,b:Print):ReturnLink|undefined{
  const a=x.prior,{shift,margin}=x
  const pitch=!!(a.movement>.055&&b.movement>.055)
  let before=new Float32Array(N+1).fill(-100),now=before.slice()
  before[0]=0
  let best=-2,coverage=0,opening=0
  for(let i=0;i<N;i++){
    now.fill(-100)
    for(let j=Math.max(0,i-2);j<Math.min(N,i+3);j++){
      const colour=sim(a.values,i,b.values,j,shift)
      const direction=1-Math.min(1.65,Math.abs(a.trend[i]-b.trend[j])*1.9)
      const weight=pitch?.15:0
      const value=colour*(1-weight)+direction*weight
      now[j+1]=Math.max(before[j]+value,Math.max(before[j+1],now[j])-.24+.42*value)
    }
    const t=before;before=now;now=t
    if(i===7)opening=before[i+1]/8
    if(i>=N-6){
      const score=before[i+1]/(i+1)-.018*(N-1-i)
      if(score>=best){best=score;coverage=(i+1)/N}
    }
  }
  const variation=Math.min(a.variation,b.variation)
  const evidence=.65*best+.20*x.score+.15*opening
  // A retriggered single note often varies during rests. It cannot
  // substitute for a distinctive route through several tonal states.
  const stability=smooth(.105,.32,variation)
  const presence=smooth(.18,.44,Math.min(a.activity,b.activity))
  const reliability=smooth(.50,.90,evidence)*(.48+.52*stability)*(.55+.45*presence)
  const shiftSupport=smooth(.02,.30,margin)
  if(best<.54||opening<.36||reliability<.27||shift&&shiftSupport<.18)return
  return {start:b.unit.start,end:b.unit.end,prior:a.unit.start,priorEnd:a.unit.end,
    shift:shift>6?shift-12:shift,shiftSupport,similarity:clamp(evidence),support:clamp(reliability),
    change:variation,stretch:b.duration/a.duration,aligned:coverage,evidence:pitch?'chroma and line':'chroma',origin:b.unit.origin}
}

/** Storage grows linearly with retained links. Search includes recent
 * fragments plus bounded older exemplars by change signature. It never
 * builds a frame-by-frame or a section-by-section similarity matrix. */
export function* matchSteps(input:MotifInput,parts:Fragment[]){
  const links:ReturnLink[]=[]
  const recent:Print[]=[]
  const entries:Print[]=[]
  const byKey=new Map<number,Print[]>()
  for(let i=0;i<parts.length;i++){
    if(i%3===0)yield i/parts.length
    const unit=parts[i],b=token(input,unit)
    if(!b)continue
    const bucket=byKey.get(b.key)??[]
    const trials=[]
    for(const a of new Set([...recent,...entries,...bucket])){
      const r=a.duration/b.duration
      if(a.unit.end>unit.start+.16||r<.74||r>1.36)continue
      const v=rough(a,b)
      if(v.score>.39)trials.push(v)
    }
    let best:ReturnLink|undefined
    const value=(r:ReturnLink)=>.72*r.similarity+.28*r.support+
      .03*Number(r.origin==='section')-.02*Number(r.shift!==0)-.048*Math.abs(Math.log(r.stretch))
    for(const trial of trials.sort((a,b)=>b.score-a.score).slice(0,6)){
      const link=align(trial,b)
      if(link&&(!best||value(link)>value(best)))best=link
    }
    if(best)links.push(best)
    if(b.unit.origin==='section'){
      if(entries.length>=40)entries.splice(20,1)
      entries.push(b)
    }
    if(bucket.length>=12)bucket.splice(5,1)
    bucket.push(b)
    byKey.set(b.key,bucket)
    if(recent.length>=54)recent.shift()
    recent.push(b)
  }
  return links
}
export function identifyReturns(input:MotifInput,parts:Fragment[]){
  const it=matchSteps(input,parts)
  for(;;){const s=it.next();if(s.done)return s.value}
}
export function compactLinks(links:ReturnLink[]){
  // Preserve the most distinctive instance at an entrance. Nested
  // repetitions support it, but a loop cannot cast an unlimited vote.
  const kept:ReturnLink[]=[]
  for(const x of links.sort((a,b)=>b.support-a.support||b.similarity-a.similarity||a.start-b.start)){
    if(kept.some(l=>Math.abs(l.start-x.start)<2.33))continue
    kept.push(x)
  }
  return kept.sort((a,b)=>a.start-b.start)
}
