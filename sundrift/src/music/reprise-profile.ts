/** Contrast a change with other passes through the same figure. Each
 * lag keeps one running integral, never a dense similarity matrix.
 * There is no metrical clock. Similarity must persist for several seconds
 * and beat nearby off-phase comparisons before a loop can veto a change. */
import { clamp, smooth } from '../math.ts'
import { BANDS, SPECTRA_PER_SECOND } from '../spectrum.ts'
import type { Features } from './features.ts'
import { run } from './pass.ts'

const HZ=5
const width=BANDS.length,dims=12+width
type Input=Pick<Features,'chroma'|'spectrum'|'duration'|'energy'>
export interface Reprises {
  hz:number
  /** One or both sides fit an earlier or later passage. */
  turn:Float32Array
  /** A continuous figure overlaps the proposed cut on both sides. */
  steady:Float32Array
  /** A continuous figure changes level, independent of its shape. */
  level:Float32Array
  /** Strongest lag for cue inspection only. */
  period:Float32Array
}
export function* repriseSteps(f:Input){
  const n=Math.max(1,Math.ceil(f.duration*HZ))
  const p=new Float32Array(n*dims),amp=new Float32Array(n)
  const turn=new Float32Array(n),steady=turn.slice(),level=turn.slice(),period=turn.slice()
  const activity=turn.slice()
  const end=f.chroma.length/12
  for(let i=0;i<n;i++){
    if(i%128===0)yield .08*i/n
    const a=i*dims
    const from=Math.round(i*SPECTRA_PER_SECOND/HZ),to=Math.min(end,Math.round((i+1)*SPECTRA_PER_SECOND/HZ))
    let l=0
    for(let j=from;j<to;j++){
      for(let k=0;k<12;k++)p[a+k]+=f.chroma[j*12+k]
      for(let k=0;k<width;k++){
        const v=f.spectrum[width*j+k]
        p[a+12+k]+=v
        l+=v*v
      }
    }
    let mag=0,power=0
    for(let k=0;k<12;k++)mag+=p[a+k]*p[a+k]
    for(let k=12;k<dims;k++)power+=p[a+k]*p[a+k]
    const g=Math.sqrt(.61/(mag+1e-8)),h=Math.sqrt(.39/(power+1e-8))
    for(let k=0;k<12;k++)p[a+k]*=g
    for(let k=12;k<dims;k++)p[a+k]*=h
    amp[i]=Math.log(.0001+l/Math.max(1,to-from))
    activity[i]=smooth(.002,.065,f.energy[Math.min(f.energy.length-1,20*i+9)])
  }
  const dot=(i:number,j:number)=>{
    const a=i*dims,b=j*dims
    let x=0
    for(let k=0;k<dims;k++)x+=p[a+k]*p[b+k]
    return x
  }
  const changes=new Float32Array(n)
  const diff=new Float32Array(n+1),quality=diff.slice(),gain=diff.slice(),square=diff.slice(),valid=diff.slice()
  const hi=Math.min(n-9,HZ*48)
  // Compare fully independent windows. One flat tone should not count
  // as a repeating arrangement. Measure off-phase similarity separately.
  for(let i=0;i<n;i++)changes[i]=1-(dot(i,Math.max(0,i-5))+dot(i,Math.min(n-1,i+5)))*.5
  for(let lag=14;lag<=hi;lag++){
    if(lag%Math.max(1,Math.floor(5600/n))===0)yield .08+.90*lag/hi
    const m=n-lag
    for(let i=0;i<m;i++){
      const j=i+lag
      const w=activity[i]*activity[j]
      const delta=Math.max(0,1-dot(i,j))
      const q=delta+.062*Math.abs(changes[i]-changes[j])
      const contrast=.5*(changes[i]+changes[j])
      const d=amp[j]-amp[i]
      diff[i+1]=diff[i]+q*w
      quality[i+1]=quality[i]+contrast*w
      gain[i+1]=gain[i]+d*w
      square[i+1]=square[i]+d*d*w
      valid[i+1]=valid[i]+w
    }
    const len=Math.min(lag-1,23)
    for(let i=8;i<=m-8;i++){
      const a=Math.max(0,i-len),b=Math.min(m,i+len)
      const l=valid[i]-valid[a],r=valid[b]-valid[i]
      if(l<(i-a)*.64||r<(b-i)*.64||l+r<1.17*len)continue
      const before=(diff[i]-diff[a])/l,after=(diff[b]-diff[i])/r
      const c=(quality[i]-quality[a])/l,d=(quality[b]-quality[i])/r
      const prior=smooth(.018,.087,c-before)*(1-smooth(.012,.067,before))
      const next=smooth(.018,.087,d-after)*(1-smooth(.012,.067,after))
      if(Math.max(prior,next)<.035)continue
      const edgeConfidence=smooth(7,14,Math.min(l,r))
      const u=(gain[i]-gain[a])/l,v=(gain[b]-gain[i])/r
      const variance=Math.max(0,(square[i]-square[a])/l-u*u+(square[b]-square[i])/r-v*v)
      const same=Math.min(prior,next)
      const delta=Math.abs(before-after)
      const nearby=3
      const leftInstant=(diff[i]-diff[i-nearby])/nearby
      const rightInstant=(diff[i+nearby]-diff[i])/nearby
      const localized=clamp(Math.sign(after-before)*(rightInstant-leftInstant)/.14)
      const change=delta/(delta+.054)*(.83+.57*localized)
      // If the match ended, the new event is on the later copy.
      // If it began, the event is on the earlier one. Keep both when
      // the direction is ambiguous and corroborate in the next stage.
      const id=before<after?i+lag:i
      const strength=clamp(change*(before<after?prior:next))*edgeConfidence
      if(turn[id]<strength){turn[id]=strength;period[id]=lag/HZ}
      const step=edgeConfidence*same*smooth(.28,.65,Math.abs(u-v))*(1-smooth(.025,.19,variance))
      if(steady[i]<same)steady[i]=same
      if(steady[i+lag]<same)steady[i+lag]=same
      // A gain difference at only one end of a match must not invent
      // its reciprocal transition at the other end of the lag.
      if(step>0)for(let k=i;k<=i+lag;k+=lag){
        const edge=(amp[k]+amp[k+1]-amp[k-1]-amp[k-2])*.5
        level[k]=Math.max(level[k],step*smooth(.17,.53,Math.abs(edge)))
      }
    }
  }
  return {hz:HZ,turn,steady,level,period} satisfies Reprises
}
export function reprises(f:Input){return run(repriseSteps(f))}

/** A proposed accent may have been snapped to the next strong onset.
 * Mark the neighborhood only for exceptionally similar active material.
 * Actual reentry after an extended rest has independent precedence. */
export function gainSteps(gain:Float32Array,rep:Reprises){
  for(let i=0;i<rep.level.length;i++){
    const v=rep.level[i]
    if(v<=.48)continue
    for(let j=Math.max(0,i-5);j<=Math.min(gain.length-1,i+5);j++){
      const radius=Math.abs(j-i)
      gain[j]=Math.max(gain[j],v*(1-.35*smooth(1,5,radius)))
    }
  }
}
