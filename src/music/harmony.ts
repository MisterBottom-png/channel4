import { clamp, smooth } from '../math.ts'
import { cosine } from './curves.ts'
import type { Peaks } from './peaks.ts'
import type { Line } from './voices.ts'

/** One profile every 200 ms. Root plus 12 means minor. -1 is
 * explicitly unknown, including ambiguous collections and silence.
 * Chords are families, not a reconstruction or a written score. */
export const HARMONY_HZ=5
export type HarmonicEstimate={
  code:Int8Array;other:Int8Array;support:Float32Array;margin:Float32Array
}
export interface Harmony {
  hz:number;origin:number
  tuningCents:number;tuningEvidence:number
  profile:Float32Array;bassClass:Int8Array;change:Float32Array
  chord:HarmonicEstimate;key:HarmonicEstimate
}
const keys=[
  [1,.02,.57,.047,.79,.69,.08,.91,.05,.6,.17,.48],
  [1,.04,.5,.81,.047,.63,.1,.91,.59,.06,.52,.33]
]

function reading(n:number):HarmonicEstimate{
  return {code:new Int8Array(n).fill(-1),other:new Int8Array(n).fill(-1),
    support:new Float32Array(n),margin:new Float32Array(n)}
}

function accumulate(x:Float32Array,a:number,b:number,q:Float32Array,center:number){
  const n=x.length/12
  q.fill(0)
  let sum=0
  for(let i=Math.max(0,a);i<Math.min(n,b);i++){
    const w=1-Math.abs(center-i)/(center+1-a)
    for(let k=0;k<12;k++){
      const v=x[i*12+k]*w
      q[k]+=v
      sum+=v
    }
  }
  if(sum>0)for(let k=0;k<12;k++)q[k]/=sum
  return sum
}
function vote(rows:HarmonicEstimate,i:number,ranks:Float32Array,minimum:number,ambiguity:number){
  let a=0,b=1
  if(ranks[a]<ranks[b]){a=1;b=0}
  for(let k=2;k<24;k++){
    const q=ranks[k]
    if(q>ranks[a]){b=a;a=k}
    else if(q>ranks[b])b=k
  }
  const margin=ranks[a]-ranks[b]
  const support=clamp(ranks[a])
  rows.support[i]=support;rows.margin[i]=margin
  if(support>=minimum&&margin>=ambiguity)rows.code[i]=a
  if(ranks[b]>=minimum*.76)rows.other[i]=rows.code[i]===a?b:a
}
function family(p:Float32Array,low:number,ranks:Float32Array){
  for(let k=0;k<24;k++){
    const r=k%12
    const a=p[r],b=p[(r+(k<12?4:3))%12],c=p[(r+7)%12]
    const weak=Math.min(a,b,c)
    const mass=a+b+c
    // Bass can break a near tie but cannot rescue a missing third.
    ranks[k]=(.78*mass+.14*smooth(.025,.16,weak)+.05*a+.03*Number(low===r))*smooth(.018,.064,weak)
  }
}
function tonic(p:Float32Array,ranks:Float32Array){
  let v=0,number=0
  for(let k=0;k<12;k++){v+=(p[k]-1/12)**2;number+=Number(p[k]>.042)}
  const coverage=smooth(3,6,number)
  for(let k=0;k<24;k++){
    const m=keys[k<12?0:1]
    let s=0,sum=0,norm=0
    for(let j=0;j<12;j++){
      sum+=m[j];norm+=m[j]*m[j]
      s+=m[j]*(p[(j+k)%12]-1/12)
    }
    const match=s/Math.sqrt(v*(norm-sum*sum/12)+1e-10)
    ranks[k]=coverage*match
  }
}

/** A small semi-Markov approximation at 5 Hz. Use two time supports,
 * allow the null state anywhere, and lower the cost of changing near a
 * measured turn. A key proposal can break a tie, never fill a rest. */
function sequence(profile:Float32Array,bass:Int8Array,key:HarmonicEstimate,change:Float32Array){
  const n=bass.length,unknown=24,width=25
  const out=reading(n)
  const evidence=new Float32Array(24*n),chroma=new Float32Array(12)
  const fast=new Float32Array(24),slow=fast.slice(),scores=fast.slice()
  const back=new Uint8Array(width*n)
  let a=new Float64Array(width),b=a.slice()
  for(let i=0;i<n;i++){
    const power=accumulate(profile,i-2,i+3,chroma,i)
    family(chroma,bass[i],fast)
    accumulate(profile,i-6,i+7,chroma,i)
    let low=-1,best=1
    for(let k=0;k<12;k++){
      let weight=0
      for(let j=Math.max(0,i-5);j<Math.min(n,i+6);j++)if(bass[j]===k)weight+=1-.11*Math.abs(j-i)
      if(weight>best){best=weight;low=k}
    }
    family(chroma,low,slow)
    for(let k=0;k<24;k++){
      const degree=(k-key.code[i]+24)%12
      const harmonic=key.code[i]===-1?0:keys[+(key.code[i]>=12)][degree]
      scores[k]=(.42*fast[k]+.55*slow[k]+.044*harmonic+.025*Number(k%12===low))*smooth(.24,1.3,power)
      evidence[i*24+k]=scores[k]
    }
    vote(out,i,scores,.48,.045)
    let winner=0
    for(let k=1;k<width;k++)if(a[k]>a[winner])winner=k
    for(let k=0;k<=unknown;k++){
      const switchCost=k===unknown||winner===unknown?.18:.47-.32*change[i]
      const prev=a[k]>=a[winner]-switchCost?k:winner
      back[i*width+k]=prev
      const gain=k===unknown?.374:scores[k]
      b[k]=a[prev]+gain
    }
    const tmp=b;b=a;a=tmp
  }
  let best=a.indexOf(Math.max(...a))
  for(let i=n-1;i>=0;i--){
    const old=out.code[i]
    if(best===unknown||evidence[i*24+best]<.265){
      if(old!==-1)out.other[i]=old
      out.code[i]=-1
    }else{
      const k=evidence[24*i+best]
      let next=-1,second=0
      for(let j=0;j<24;j++)if(j!==best&&evidence[i*24+j]>second){
        next=j;second=evidence[24*i+j]
      }
      out.other[i]=second>.3?next:-1
      out.margin[i]=clamp(k-second)
      out.support[i]=k
      out.code[i]=best
    }
    best=back[i*width+best]
  }
  return out
}
export function harmony(p:Peaks,x:{chroma:Float32Array;bass:Line},decode=true):Harmony {
  const size=Math.ceil(p.tone.length/5)
  const profile=new Float32Array(12*size)
  const bassClass=new Int8Array(size).fill(-1),change=new Float32Array(size)
  const chord=reading(size),key=reading(size)
  const ranks=new Float32Array(24),q=new Float32Array(12)
  const stamp=new Float32Array(12),lo=stamp.slice()
  // Pool 25 Hz peaks with explicit voicing. Dominant low pitches are
  // a separate hint. Equalize pitch classes across a quiet return.
  for(let i=0;i<size;i++){
    const j=i*5
    let mass=0
    lo.fill(0)
    for(let t=Math.max(0,j-2);t<Math.min(j+3,p.tone.length);t++){
      const w=p.tone[t]
      for(let k=0;k<12;k++)profile[12*i+k]+=w*x.chroma[t*12+k]
      if(x.bass.presence[t]>.24)lo[Math.round(x.bass.pitch[t]-p.tuning)%12]+=x.bass.presence[t]
      mass+=w
    }
    if(mass>.2){
      const gain=Math.min(1,mass/2)/mass
      for(let k=0;k<12;k++)profile[12*i+k]*=gain
    }
    const strongest=Math.max(...lo)
    if(strongest>1.18)bassClass[i]=lo.indexOf(strongest)
  }
  for(let i=0;i<size;i++){
    const energy=accumulate(profile,i-2,i+3,q,i)
    if(energy>.94){
      family(q,bassClass[i],ranks)
      vote(chord,i,ranks,.51,.062)
    }
    if(accumulate(profile,i-38,i+39,q,i)>8){
      tonic(q,ranks)
      vote(key,i,ranks,.6,.054)
    }
    const left=accumulate(profile,i-6,i,stamp,i-3)
    const right=accumulate(profile,i,i+6,q,i+3)
    change[i]=clamp(1-cosine(stamp,q))*smooth(.55,2,Math.min(left,right))
  }
  // Suppress a single 200 ms vote between identical reliable neighbours.
  // Never extrapolate through genuinely unvoiced intervals.
  for(const rows of [chord,key]){
    const raw=rows.code.slice()
    for(let i=1;i<size-1;i++){
      if(raw[i-1]===raw[i+1]&&raw[i]!==raw[i-1]&&rows.support[i]>.33&&rows.margin[i]<.13)
        rows.code[i]=raw[i-1]
    }
  }
  return {hz:HARMONY_HZ,origin:0,tuningCents:p.tuning*100,tuningEvidence:p.tuningStrength,profile,bassClass,change,chord:decode?sequence(profile,bassClass,key,change):chord,key}
}
