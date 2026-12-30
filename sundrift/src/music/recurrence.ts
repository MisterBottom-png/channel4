import { run } from './pass.ts'
import { clamp, lerp } from '../math.ts'
import { percentile } from './curves.ts'

/** Change in harmonic texture and entrances/exits of repeated material.
 * Compute self-similarity one time lag at a time (bounded cost per second,
 * no full NxN allocation). No tempo or signature is needed for this pass. */
const STEP=.25
const length=12
export function recurrence(chroma:Float32Array,rate:number){
  return run(recurrenceSteps(chroma,rate))
}
export function* recurrenceSteps(chroma:Float32Array,rate:number){
  const n=Math.max(1,Math.ceil(chroma.length/(rate*length*STEP)))
  const data=new Float32Array(n*length)
  const sums=new Float64Array((n+1)*length)
  for(let i=0;i<n;i++){
    const a=Math.round(i*STEP*rate),b=Math.min(chroma.length/length,Math.round((i+1)*STEP*rate))
    const row=i*length
    let mean=0,mag=0
    for(let j=a;j<b;j++){
      for(let k=0;k<length;k++){
        data[row+k]+=chroma[j*length+k]
        mean+=chroma[j*length+k]/length
      }
    }
    for(let k=0;k<length;k++){
      data[row+k]-=mean
      mag+=data[row+k]**2
    }
    const scale=1/Math.sqrt(mag+1e-8)
    for(let k=0;k<length;k++){
      data[row+k]*=scale
      sums[row+length+k]=sums[row+k]+data[row+k]
    }
  }
  // With unit vectors, the square of the difference of the means is the
  // dot-product checkerboard novelty kernel evaluated at the split.
  function contrast(i:number,r:number){
    const a=Math.max(0,i-r),b=Math.min(n,i+r)
    if(i===a||i===b)return 0
    let total=0
    for(let k=0;k<length;k++){
      const left=(sums[i*length+k]-sums[a*length+k])/(i-a)
      const right=(sums[b*length+k]-sums[i*length+k])/(b-i)
      total+=(right-left)**2
    }
    return Math.sqrt(total)*Math.min(1,(i-a)/9,(b-i)/9)
  }
  const local=new Float32Array(n),reprise=new Float32Array(n)
  for(let i=1;i<n;i++){
    local[i]=.38*contrast(i,10)+.39*contrast(i,21)+.23*contrast(i,40)
  }
  const diag=new Float32Array(n+1)
  const raw=new Float32Array(n)
  const end=Math.min(n-9,672)
  for(let lag=18;lag<end;lag++){
    if(lag%Math.max(1,Math.floor(18000/n))===0)yield lag/end
    const size=n-lag
    for(let i=0;i<size;i++){
      let dot=0
      const start=i*length,other=(i+lag)*length
      for(let k=0;k<length;k++)dot+=data[start+k]*data[other+k]
      raw[i]=dot
    }
    for(let i=0;i<size;i++){
      // Allow one frame of local rubato.
      const close=Math.max(i?raw[i-1]:0,i+1<size?raw[i+1]:0)
      diag[i+1]=diag[i]+.67*raw[i]+.33*Math.max(raw[i],close)
    }
    const half=Math.min(17,Math.floor(lag*.6))
    for(let i=0;i<=size;i++){
      const a=Math.max(0,i-half),b=Math.min(size,i+half)
      const left=(diag[i]-diag[a])/half,right=(diag[b]-diag[i])/half
      const best=Math.max(left,right)
      if(best<.38)continue
      const score=clamp((best-.38)*2.1)*clamp((Math.abs(right-left)-.09)*1.85)
      if(i<n)reprise[i]=Math.max(reprise[i],score)
      if(i+lag<n)reprise[i+lag]=Math.max(reprise[i+lag],score)
    }
  }
  const base=percentile(local,.51),high=percentile(local,.95)
  const strength=local.map((x,i)=>clamp(.65*clamp((x-base)/Math.max(.24,high-base))+.64*reprise[i]))
  const at=(t:number)=>{
    const u=clamp(t/STEP,0,n-1)
    const i=Math.floor(u)
    return lerp(strength[i],strength[Math.min(i+1,n-1)],u-i)
  }
  return {at,local,reprise,strength,step:STEP}
}

/** Reduced, chroma-only diagnostic for collections with no sound or
 * percussion features. Uses the identical descriptors returned above. */
export function harmonicBorders(r:ReturnType<typeof recurrence>,contrastOnly=false){
  const base=percentile(r.local,.51),high=percentile(r.local,.95)
  const level=contrastOnly?r.local.map(x=>.65*clamp((x-base)/Math.max(.24,high-base))):r.strength
  const n=level.length
  const picks:number[]=[]
  const peaks:number[]=[]
  for(let i=10;i<=n-10;i++){
    if(level[i]>=.31&&level[i]>=level[i-1]&&level[i]>level[i+1])peaks.push(i)
  }
  for(const i of peaks.sort((a,b)=>level[b]-level[a])){
    if(picks.every(j=>Math.abs(i-j)*r.step>=8))picks.push(i)
  }
  return picks.sort((a,b)=>a-b).map(i=>i*r.step)
}
