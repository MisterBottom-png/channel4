/** Candidate-local evidence. Share the existing short FFT. Summarize
 * every second frame, then gather a small context at each candidate.
 * No global pulse, timbre identity, selected time or file length input. */
import {clamp} from '../math.ts'
import {stage,run} from './pass.ts'
import type {Air} from './tiles.ts'
import {INPUTS,transientSteps,type ShortObserver} from './transients.ts'

const bands=[1,3,5,8,14,24,41,70,128]
const flux=[1,5,14,41,128]
const texture=[3,14,41,128]
const windows=[[-6,-2],[-1,2],[2,5],[5,10],[10,18]]
const S=18,P=4
export const SHAPE=INPUTS+S*windows.length+P*3
const unit=(x:number)=>Math.round(255*clamp(x))

function spectra(n:number){
  const frames=new Uint8Array(S*n)
  const mag=new Float32Array(129),previous=new Float32Array(129)
  const power=new Float32Array(128)
  const observe:ShortObserver=(t,re,im)=>{
    let at=t*S
    let total=0
    for(let k=1;k<128;k++){
      const e=re[k]*re[k]+im[k]*im[k]
      total+=e
      mag[k]=Math.sqrt(e)
      power[k]=e
    }
    const eps=1e-14+total*1e-9
    for(let k=0;k<8;k++){
      let energy=0
      for(let j=bands[k];j<bands[k+1];j++)energy+=power[j]
      frames[at++]=unit(Math.sqrt(energy/(total+eps)))
    }
    // Positive spectral flux with a one-bin maximum filter above 650 Hz.
    // Pitch changes should move an existing peak without re-triggering it.
    for(let k=0;k<4;k++){
      let rising=0,all=0
      for(let j=flux[k];j<flux[k+1];j++){
        const was=k<2?previous[j]:Math.max(previous[j],previous[j-1],previous[j+1])
        const d=Math.max(0,mag[j]-was)
        rising+=d*d
        all+=power[j]
      }
      frames[at++]=unit(Math.sqrt(rising/(all+eps)))
    }
    for(let k=0;k<3;k++){
      let arithmetic=0,log=0,peak=0
      const a=texture[k],b=texture[k+1],m=b-a
      for(let j=a;j<b;j++){
        const p=power[j]
        log+=Math.log(p+eps)
        arithmetic+=p
        peak=Math.max(peak,p)
      }
      frames[at++]=arithmetic>eps*m?unit(Math.exp(log/m)/(arithmetic/m+eps)):0
      frames[at++]=unit(Math.sqrt(peak/(arithmetic+eps)))
    }
    previous.set(mag)
  }
  return {observe,frames}
}

/** 48 ms local periodicity estimate at 4 kHz, with a triangular
 * prefilter. Compare the same number of samples for each lag. This
 * favors a stationary harmonic over both noise and a falling membrane. */
function periodic(pcm:Float32Array,center:number,v:Float32Array,at:number,buf:Float32Array){
  const first=center-288
  let sum=0,square=0,top=0
  for(let j=0;j<192;j++){
    const i=first+j*3
    const a=pcm[i-1]||0,b=pcm[i]||0,c=pcm[i+1]||0
    const x=(a+2*b+c)*.25
    buf[j]=x
    top=Math.max(top,Math.abs(a),Math.abs(b),Math.abs(c))
    sum+=x
    square+=a*a+b*b+c*c
  }
  if(square<1e-12)return
  let energy=0
  const mean=sum/192
  for(let j=0;j<192;j++){
    const x=buf[j]-mean
    buf[j]=x
    if(j<96)energy+=x*x
  }
  let best=0,lag=0,prior=1,prev=1
  let shifted=energy
  for(let k=1;k<=96;k++){
    const old=buf[k-1],next=buf[k+95]
    shifted+=next*next-old*old
    if(k<3)continue
    let dot=0
    for(let i=0;i<96;i++)dot+=buf[i]*buf[i+k]
    const score=dot/Math.sqrt(energy*Math.max(0,shifted)+1e-20)
    if(prev>=score&&prev>prior&&prev>best){
      best=prev
      lag=k-1
    }
    prior=prev
    prev=score
  }
  v[at]=unit(best)/255
  v[at+1]=unit(best*lag/96)/255
  v[at+2]=unit(top/Math.sqrt(square/576)*.125)/255
  v[at+3]=unit((shifted-energy)/(shifted+energy+1e-12)*.5+.5)/255
}

export function* shapeSteps(pcm:Float32Array,rate:number,air:Air){
  if(rate!==12000)throw Error('Requires the 12 kHz analysis stream')
  const n=Math.ceil(pcm.length/120)
  const {frames,observe}=spectra(n)
  const list=yield* stage(transientSteps(pcm,rate,air,observe),0,.68)
  const buf=new Float32Array(192)
  for(const [index,c] of list.entries()){
    if(!(index&63))yield .68+.32*index/Math.max(1,list.length)
    const v=new Float32Array(SHAPE)
    v.set(c.values)
    let at=INPUTS
    const t=Math.floor(c.frame*.5)
    for(const [start,end] of windows){
      const a=Math.max(0,t+start),b=Math.min(n,t+end)
      // No zero padding features that encode a known position in a clip.
      const scale=1/(255*Math.max(1,b-a))
      for(let j=0;j<S;j++){
        let sum=0
        for(let i=a;i<b;i++)sum+=frames[i*S+j]
        v[at++]=sum*scale
      }
    }
    for(const offset of [2,6,12]){
      periodic(pcm,(t+offset)*120,v,at,buf)
      at+=P
    }
    c.values=v
  }
  return list
}
export function shapeInputs(...args:Parameters<typeof shapeSteps>){return run(shapeSteps(...args))}
