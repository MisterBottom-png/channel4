/** A structural metrical prior is not a beat grid. Leave-one-out peaks
 * support recurring lags at either side, with a radius for tempo drift.
 * Taper harmonic evidence when the passage through a cycle is continuous.
 * This module is never passed a genre, tempo target, or annotation. */
import {clamp,smooth} from '../../../src/math.ts'
import {roleContrast,localize} from '../../../src/music/form-peaks.ts'

export function field(p:Float32Array,r:Float32Array){
  const n=p.length
  const indices:number[]=[]
  for(let i=10;i<=n-10;i++)
    if(p[i]>=.20&&p[i]>=p[i-1]&&p[i]>p[i+1])indices.push(i)
  // Soft suppression within 1.5 s, then vote for common time intervals.
  const peaks=indices.map(i=>{
    let strongest=0
    for(let k=i-5;k<=i+5;k++)strongest=Math.max(strongest,p[k])
    const level=Math.max(0,(p[i]-.24)/.76)
    const role=roleContrast(r,n,i)
    return {i,phase:localize(p,i)*4,x:p[i],role,w:level**2*Math.exp(-16*(strongest-p[i]))}
  })
  const period=new Float32Array(199)
  let pairs=0
  for(let j=0;j<peaks.length;j++){
    const a=peaks[j]
    for(let k=j-1;k>=0;k--){
      const b=peaks[k],distance=a.phase-b.phase
      if(distance>202)break
      if(distance<18)continue
      const w=a.w*b.w
      pairs+=w
      const t=Math.round(distance)
      for(let d=Math.max(18,t-4);d<=Math.min(t+4,period.length-1);d++)
        period[d]+=w*Math.exp(-.32*(distance-d)**2)
    }
  }
  const average=pairs*3.13/(period.length-18)
  const typical=period.map((value,i)=>{
    const base=average*Math.max(.2,1-i/n)
    return Math.max(0,value-base)
  })
  let top=0
  for(const z of typical)top=Math.max(z,top)
  const reliability=smooth(.3,1.8,top-.9*average)
  const point=peaks.map(({i,phase,x,role,w},idx)=>{
    let agreeing=0,total=0
    const spans=peaks.slice(Math.max(0,idx-32),idx+33)
    const a:number[]=[]
    for(const z of spans){
      const d=Math.round(Math.abs(z.phase-phase))
      if(d<18||d>=period.length)continue
      // Discount this very pair's vote. A solitary repeated gap is weak.
      const support=Math.max(0,typical[d]-z.w*w)
      const confidence=clamp(support/(top+.25))
      agreeing+=confidence*z.w
      total+=z.w
      a.push(confidence*z.w)
    }
    const balance=agreeing/Math.max(1,total)
    const recurring=(a.sort((x,y)=>y-x)[0]??0)
    // Is there a matching interval on the other side? Use actual elapsed
    // duration, rather than a fixed count of beats or bars.
    let symmetric=0
    for(let k=idx-1;k>=0;k--){
      const b=peaks[k],d=phase-b.phase
      if(d>208)break
      if(d<18)continue
      const sigma=Math.min(5,.8+.017*d)
      for(let h=idx+1;h<peaks.length;h++){
        const c=peaks[h],delta=Math.abs(c.phase-phase-d)
        if(c.phase-phase>d+sigma*3)break
        if(delta>sigma*3)continue
        symmetric=Math.max(symmetric,Math.sqrt(b.w*c.w)*Math.exp(-.5*(delta/sigma)**2))
      }
    }
    return {i,phase,x,role,w,symmetric,recurring,balance}
  })
  let sum=0,local=0
  for(const q of point){sum+=q.w;local+=q.w*q.balance}
  const med=local/Math.max(1,sum)
  return {point:point.map(q=>({...q,weight:reliability*(q.balance-med)})),p}
}
export const changes=['role','period','recur','recurStrong','mirror','mixed','both'] as const
export function decode({point,p}:ReturnType<typeof field>,mode:typeof changes[number],level:number,amount:number){
  const candidates:{score:number;i:number;phase:number}[]=[]
  for(const q of point){
    const {role,x,weight,symmetric,recurring,i,phase}=q
    const prior=mode==='role'?0:mode==='period'?weight:
      mode==='recur'?recurring-.28:mode==='recurStrong'?recurring*smooth(.28,.65,role):mode==='mirror'?symmetric-.26:
      mode==='both'?weight*.8+(symmetric-.24)*.5:
      weight*.65+(recurring-.29)*.25+(symmetric-.25)*.35
    const score=x+.16*(role-.42)+amount*prior
    if(score>=level)candidates.push({score,i,phase})
  }
  const chosen:number[]=[],timings:number[]=[]
  for(const c of candidates.sort((a,b)=>b.score-a.score)){
    const i=c.i
    if(chosen.every(j=>{
      const d=Math.abs(i-j)
      if(d>=32)return true
      if(d<9)return false
      let min=1
      for(let u=Math.min(i,j)+1;u<Math.max(i,j);u++)min=Math.min(p[u],min)
      return min<.2+.22*d/32&&Math.min(p[i],p[j])>.93-.17*d/32
    })){chosen.push(i);timings.push(c.phase*.25)}
  }
  return timings.sort((a,b)=>a-b)
}
