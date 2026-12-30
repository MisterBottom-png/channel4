import { run, stage, type Pass } from './pass.ts'
/** Multi-label transients. The 21.3 ms Hann transform runs at 200 Hz.
 * All values use a fixed decoded-sample origin. Timing suppression for
 * each footprint is independent of gesture and gameplay spacing. */
import { clamp, TAU, smooth } from '../math.ts'
import { DETAIL_HZ, type Air } from './tiles.ts'
import { percentile } from './curves.ts'

const SIZE=256,H=128,B=6
const windowing=new Float32Array(SIZE),sin=new Float32Array(H),cos=new Float32Array(H)
const reverse=new Uint8Array(SIZE)
for(let i=0;i<SIZE;i++){
  reverse[i]=(reverse[i>>1]>>1)|((i&1)<<7)
  windowing[i]=.5-.5*Math.cos(TAU*i/(SIZE-1))
  if(i<H){sin[i]=-Math.sin(TAU*i/SIZE);cos[i]=Math.cos(TAU*i/SIZE)}
}
export type Footprint='impact'|'strike'|'tick'
const names:Footprint[]=['impact','strike','tick']
export type Transient={kind:Footprint;start:number;peak:number;end:number;strength:number;evidence:number;spread:number}
export type OnsetInput={frame:number;values:Float32Array}
export type ShortObserver=(frame:number,re:Float32Array,im:Float32Array)=>void
type ShortBank={bands:Float32Array[];noise:Float32Array}
export const INPUTS=6*B+5

function* bank(pcm:Float32Array,rate:number,air?:Air,observe?:ShortObserver):Pass<ShortBank>{
  const n=Math.max(1,Math.ceil(pcm.length*DETAIL_HZ/rate))
  const bands=Array.from({length:B},()=>new Float32Array(n)),noise=new Float32Array(n)
  const re=new Float32Array(SIZE),im=new Float32Array(SIZE)
  const bin=Uint8Array.from({length:H},(_,j)=>{
    const x=j*rate/SIZE
    return x<138?0:x<370?1:x<1100?2:x<2600?3:4
  })
  for(let i=0;i<n;i++){
    if((i&255)===0)yield i/n
    const from=Math.round(i*rate/DETAIL_HZ)-H
    for(let j=0;j<SIZE;j++){
      re[reverse[j]]=windowing[j]*(pcm[from+j]||0)
      im[j]=0
    }
    for(let half=1;half<SIZE;half*=2){
      const size=half*2
      for(let j=0;j<SIZE;j+=size)for(let k=j,z=j+half,w=0;k<j+half;k++,z++,w+=SIZE/size){
        const x=re[z]*cos[w]-im[z]*sin[w],y=im[z]*cos[w]+re[z]*sin[w]
        re[z]=re[k]-x;im[z]=im[k]-y
        re[k]+=x;im[k]+=y
      }
    }
    if(observe&&!(i&1))observe(i>>1,re,im)
    let mass=0,power=0
    for(let j=1;j<H;j++){
      const e=re[j]*re[j]+im[j]*im[j]
      bands[bin[j]][i]+=e
      if(j>=6){mass+=Math.sqrt(e);power+=e}
    }
    for(let k=0;k<B-1;k++)bands[k][i]=Math.sqrt(bands[k][i])/80
    bands[5][i]=air?.edge[i]??0
    noise[i]=clamp(mass*mass/(122*power+1e-8))
  }
  return {bands,noise}
}
/** Positive changes on separate frequency scales. A falling high-band
 * tick cannot hide an overlapping low transient. Keep only the times of
 * candidates. The working array is bounded to six values per frame. */
export function* transientSteps(pcm:Float32Array,rate:number,air?:Air,observe?:ShortObserver){
  const {bands,noise}=yield* stage(bank(pcm,rate,air,observe),0,.76)
  const n=noise.length
  const refs=bands.map(a=>Math.max(1e-5,percentile(a,.987)))
  const scale=Math.max(...refs)
  const marks=new Uint8Array(n),rise=new Float32Array(n)
  for(const [k,a] of bands.entries()){
    yield .76+.06*k/B
    if(refs[k]<scale*.002)continue
    for(let i=0;i<n;i++)rise[i]=(a[i]-(a[i-3]??0))/(refs[k]+a[i]*.32)
    for(let i=0;i<n;i++){
      const x=rise[i]
      if(x<.085||x<=(rise[i-1]??0)||x<(rise[i+1]??0))continue
      marks[i]=1
    }
  }
  const candidates:OnsetInput[]=[]
  const avg=(a:Float32Array,start:number,end:number)=>{
    let sum=0
    for(let j=Math.max(start,0);j<Math.min(n,end);j++)sum+=a[j]
    return sum/(end-start)
  }
  for(let i=0;i<n;i++){
    if((i&511)===0)yield .82+.18*i/n
    if(!marks[i])continue
    // Merge only co-located candidates within the same 10 ms window.
    if(i>0&&marks[i-1]&&candidates.at(-1)?.frame===i-1)continue
    const values=new Float32Array(INPUTS)
    let sum=0
    for(let k=0;k<B;k++){
      const a=bands[k],j=k*6
      const past=avg(a,i-10,i-3)
      const now=avg(a,i,i+4)
      let top=0
      for(let u=Math.max(i-1,0);u<Math.min(n,i+6);u++)top=Math.max(top,a[u])
      sum+=top
      const ref=refs[k]+scale*.001
      const denominator=top+ref*.025
      values[j]=clamp((top-past)/(ref+.23*top),0,1.7)
      values[j+1]=clamp((now-past)/denominator)
      values[j+2]=clamp((avg(a,i+6,i+10)-past)/denominator,-1,1.6)
      values[j+3]=clamp((avg(a,i+18,i+25)-past)/denominator,-1,1.6)
      values[j+4]=top
      values[j+5]=clamp((now-avg(a,i-4,i-1))/(ref+.23*top),-1,1.7)
    }
    for(let j=4;j<B*6;j+=6)values[j]=Math.sqrt(values[j]/(sum+1e-8))
    values[36]=avg(noise,i-9,i-3)
    values[37]=avg(noise,i,i+4)
    values[38]=avg(noise,i+5,i+10)
    values[39]=avg(noise,i+16,i+23)
    values[40]=clamp(sum/scale,0,3)*.33
    candidates.push({frame:i,values})
  }
  return candidates
}

export function transientInputs(...params:Parameters<typeof transientSteps>){return run(transientSteps(...params))}

/** Interpretable reference prior. Attack, short decay, concentration and
 * the high-band tap distinguish impacts from sustained lower notes. */
export function acousticHits(v:Float32Array){
  const spike=(i:number)=>clamp(.65*v[i]+.37*v[i+1]+.28*v[i+5]-.24*Math.max(0,v[i+3]))
  const low=spike(0),body=spike(6),mid=spike(12),splash=spike(18),hiss=spike(24),air=spike(30)
  const noise=smooth(.04,.44,v[37])
  const fall=clamp(1.45-1.6*v[3])
  const impact=low*fall*(.34+.42*clamp(v[4]*1.7)+.24*body)
  const strike=(.40*mid+.32*splash+.28*body)*(.22+.78*noise)*(.65+.35*clamp(v[10]+v[16]))
  const tick=(.73*air+.27*hiss)*(.42+.58*clamp(v[34]*4+.45*noise))
  return [impact,strike,tick]
}

export function classify(inputs:OnsetInput[],duration:number,predict=acousticHits,thresholds=[.5,.4,.45]){
  const hits:Transient[][]=[[],[],[]]
  for(const {frame,values:v} of inputs){
    const support=predict(v)
    for(let k=0;k<3;k++){
      const value=support[k]
      if(value<thresholds[k])continue
      const a=hits[k],prior=a.at(-1),separation=[.070,.040,.026][k]
      const t=frame/DETAIL_HZ
      if(t>=duration)continue
      const j=[0,12,30][k]
      const strength=clamp(Math.max(v[j],k===1?v[18]:k===2?v[24]:v[6]*.54))
      const decay=Math.max(0,v[j+3])*.116+Math.max(0,v[j+2])*.049
      const event:Transient={kind:names[k],start:Math.max(0,t-.005),peak:t,end:Math.min(duration,t+.02+decay),
        strength,evidence:clamp(value),spread:.01+.013*(1-clamp(value))+.005*(1-strength)}
      if(!prior||t-prior.peak>=separation)a.push(event)
      else if(value+.2*strength>prior.evidence+.2*prior.strength)a[a.length-1]=event
    }
  }
  return hits.flat().sort((a,b)=>a.peak-b.peak)
}
