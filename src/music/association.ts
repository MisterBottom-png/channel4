/** Coarse form-family retrieval. Compare only a bounded set of earlier
 * sections. Evidence is derived from relative patterns, without absolute
 * key, track identity, position in the file, meter or role labels. */
import { clamp } from '../math.ts'
import type { Fragment, MotifInput } from './motif.ts'

const BLOCKS=36, CHANNELS=12
export interface Fingerprint {
  part:Fragment; duration:number
  frames:Float32Array;center:Float32Array;motion:Float32Array
  voiced:number;change:number
}
function whiten(a:Float32Array,base:number){
  let x=0,y=0
  for(let i=base;i<base+CHANNELS;i++)x+=a[i]
  for(let i=base;i<base+CHANNELS;i++){
    a[i]-=x/CHANNELS
    y+=a[i]**2
  }
  if(y<1e-8){
    a.fill(0,base,base+CHANNELS)
    return 0
  }
  const w=1/Math.sqrt(y)
  for(let i=base;i<base+CHANNELS;i++)a[i]*=w
  return 1
}
function overlap(a:Float32Array,i:number,b:Float32Array,j:number,key=0){
  let s=0
  const p=i*CHANNELS,q=j*CHANNELS
  if(!key)for(let k=0;k<CHANNELS;k++)s+=a[p+k]*b[q+k]
  else for(let k=0;k<CHANNELS;k++)s+=a[p+k]*b[q+(k+key)%CHANNELS]
  return clamp(s,-1,1)
}
export function fingerprint(x:MotifInput,part:Fragment):Fingerprint{
  const {start,end}=part,duration=Math.max(.001,end-start)
  const n=x.profile.length/CHANNELS
  const frames=new Float32Array(BLOCKS*CHANNELS)
  const center=new Float32Array(CHANNELS),motion=new Float32Array(BLOCKS)
  let voiced=0,change=0,count=0
  const delta=duration*x.hz/BLOCKS
  for(let i=0;i<BLOCKS;i++){
    const a=clamp(Math.round(start*x.hz+i*delta),0,n-1)
    const b=clamp(Math.round(start*x.hz+(i+1)*delta),a+1,n)
    for(let j=a;j<b;j++){
      for(let k=0;k<CHANNELS;k++)frames[i*CHANNELS+k]+=x.profile[j*CHANNELS+k]/(b-a)
    }
    const hit=whiten(frames,i*CHANNELS)
    voiced+=hit
    for(let k=0;k<CHANNELS;k++)center[k]+=frames[i*CHANNELS+k]
    if(i>1&&hit&&overlap(frames,i-2,frames,i-2)>.5){
      motion[i]=clamp(1-overlap(frames,i-2,frames,i))
      change+=motion[i]
      count++
    }
  }
  whiten(center,0)
  return {part,duration,frames,center,motion,voiced:voiced/BLOCKS,change:change/Math.max(count,1)}
}
function related(a:Fingerprint,b:Fingerprint,k:number,span:number,scale:number=1){
  let sum=0,close=0,early=0,late=0,agree=0,active=0,ordered=0,motion=0
  for(let i=0;i<span;i++){
    const j=clamp(Math.floor((i+.5)*scale),0,BLOCKS-1)
    const same=overlap(a.frames,i,b.frames,j,k)
    const left=j>0?overlap(a.frames,i,b.frames,j-1,k):0
    const right=j+1<BLOCKS?overlap(a.frames,i,b.frames,j+1,k):0
    const soft=Math.max(same,left-.10,right-.10)
    sum+=same
    close+=soft
    if(i<span/3)early+=soft
    if(i>=span*2/3)late+=soft
    const shape=1-Math.abs(a.motion[i]-b.motion[j])
    motion+=shape
    active+=a.motion[i]
    ordered+=a.motion[i]*soft
    agree+=Number(soft>.66)
  }
  return {sum:sum/span,close:close/span,early:early/Math.ceil(span/3),late:late/Math.max(1,Math.floor(span/3)),
    agree:agree/span,motion:motion/span,ordered:ordered/(active+.5)}
}
export function contrasts(x:Fingerprint,y:Fingerprint){
  const [a,b]=x.duration<=y.duration?[x,y]:[y,x]
  const ratio=a.duration/b.duration
  let best=-2,shift=0,next=-2
  const same=overlap(a.center,0,b.center,0)
  // Retrieve a chromatic offset from a small ordered sketch. A broad
  // pitch histogram can agree on the wrong key of an altered ending.
  for(let k=0;k<12;k++){
    let test=0
    for(let i=1;i<BLOCKS;i+=3)test+=overlap(a.frames,i,b.frames,i,k)
    test=.67*test/12+.33*overlap(a.center,0,b.center,0,k)
    if(test>best){next=best;best=test;shift=k}
    else next=Math.max(next,test)
  }
  const raw=related(a,b,0,BLOCKS)
  const change=shift?related(a,b,shift,BLOCKS):raw
  const early=related(a,b,0,BLOCKS,ratio)
  const middle=Math.abs(ratio-.5)
  const low=Math.min(a.change,b.change)
  const loose=Math.max(raw.close,early.close)
  const data=Float32Array.of(
    ratio,Math.exp(-16*(1-ratio)),Math.exp(-20*middle),same,best,best-next,
    raw.sum,raw.close,raw.early,raw.late,raw.agree,raw.motion,raw.ordered,
    change.close,change.early,change.late,change.agree,change.ordered,
    early.close,early.early,early.late,early.agree,low,Math.abs(a.change-b.change),
    Math.min(a.voiced,b.voiced),same*ratio,loose*ratio,loose-same,Math.max(early.early,raw.early)*same
  )
  return {data,shift:x===a?shift:(12-shift)%12,motion:low,close:Math.max(loose,change.close),coverage:Math.min(a.voiced,b.voiced)}
}
export interface Association {
  earlier:number;later:number;support:number;shift:number;change:number;similarity:number
}
export function* associationSteps(input:MotifInput,parts:Fragment[],weights:ArrayLike<number>){
  const prints:Fingerprint[]=[],pairs:Association[]=[]
  for(const [i,section] of parts.entries()){
    if(i%2===0)yield i/parts.length
    const b=fingerprint(input,section)
    for(let j=0;j<i;j++){
      if(j>=8&&i-j>32){j=i-33;continue}
      const a=prints[j]
      if(Math.min(a.duration,b.duration)<3.05)continue
      const {data,shift,motion,close,coverage}=contrasts(a,b)
      if(weights.length!==data.length+1)throw Error('Unsupported association data')
      let z=weights[data.length]
      for(let k=0;k<data.length;k++)z+=weights[k]*data[k]
      const support=1/(1+Math.exp(-z))
      if(coverage<.45||!Number.isFinite(support))continue
      pairs.push({earlier:j,later:i,support,shift:shift>6?shift-12:shift,change:motion,similarity:close})
    }
    prints.push(b)
  }
  return pairs
}
/** Keep the family evidence separate from a strong local melodic return.
 * Prefer an established family to a chain of only loosely related links. */
export function families(n:number,rows:Association[],cut:number){
  const family=Array.from({length:n},(_,i)=>i),matches:Association[]=[]
  const scores=new Map(rows.map(r=>[r.earlier*n+r.later,r.support]))
  for(const row of rows.slice().sort((a,b)=>a.later-b.later||b.support-a.support)){
    const {earlier:a,later:b}=row
    if(row.support<cut||family[b]!==b)continue
    if(family[a]!==a&&row.support<cut+.14){
      const initial=scores.get(family[a]*n+b)
      if(initial!==undefined&&initial<cut*.52)continue
    }
    family[b]=family[a]
    matches.push(row)
  }
  return {family,matches}
}
