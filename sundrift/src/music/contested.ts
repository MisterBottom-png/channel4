import { mean, indexAt, percentile, peak } from './curves.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Decoded } from './tracker.ts'
import type { Evidence } from './beat-model.ts'

// Compare rates separately from phase. A very uncertain tempo estimate
// cannot establish a phase slip. A steady or regularly accented clock can.
export function uncertainReference(p:Pulse,g:Decoded,f:Features){
  // A fixed two-Hz navigation grid is never a measured reference.
  if(!p.pulseConfidence)return f.onset.some(v=>v>.05)
  const bpm=p.tempo.map(t=>t.bpm)
  if(percentile(bpm,.9)<1.07*percentile(bpm,.1))return false
  const a=Array.from(p.beats.subarray(0,p.tempo.length))
  const b=Array.from(g.times)
  const support=(times:number[])=>mean(times.map(t=>peak(f.onset,t,.034,.044)+.55*peak(f.flux,t,.025,.048)))
  const weight=support(b)
  return weight>.09&&weight>=.75*support(a)
}

/** The guide can follow subdivisions across a model window. Do not
 * fill every long interval from its global median. Look in both
 * directions for a return to the acoustic level. Removing a subdivision
 * needs aligned outer anchors. Adding a pulse needs a sounding attack. */
export function constrainProposal(f:Features,p:Pulse,times:number[],values:number[],e:Evidence){
  const points:number[]=[],confidence:number[]=[]
  const strongBar=(t:number)=>{
    const i=Math.round(t*50)
    return Math.max(e.bar[i-1]??-20,e.bar[i],e.bar[i+1]??-20)>0
  }
  const a=p.beats
  const support=(t:number)=>peak(f.onset,t,.034,.044)+.55*peak(f.flux,t,.025,.048)
  const period=(t:number)=>60/p.tempo[Math.min(p.tempo.length-1,indexAt(a,t))].bpm
  const match=(s:number,d:number)=>Math.abs(Math.log(s/d))<.17
  const close=(t:number)=>{
    const i=Math.min(a.length-2,indexAt(a,t))
    return Math.min(Math.abs(t-a[i]),Math.abs(a[i+1]-t))<Math.min(.075,period(t)*.20)
  }
  // Require a return to the same level. Never impose the median tempo
  // on a passage with a sustained new speed or an unaccented rest.
  function returns(i:number,side:number,d:number){
    let aligned=0
    for(let k=i;k>=0&&k+side>=0&&k<times.length&&k+side<times.length;k+=side){
      if(Math.abs(times[i]-times[k])>30*d||!match(period(times[k]),d))return false
      aligned=match(Math.abs(times[k+side]-times[k]),d)?aligned+1:0
      if(aligned>=3)return true
    }
    return false
  }
  // A heard attack with a strong bar vote, or a stronger attack than
  // its neighbours, has independent evidence against decimation.
  function subdivision(l:number,t:number,r:number) {
    const voice=support(t)
    return voice<.17||!strongBar(t)&&voice<.5*(support(l)+support(r))
  }
  for(let i=0;i<times.length;i++){
    const t=times[i],l=times[i-1],r=times[i+1],d=period(t)
    if(match(t-l,d/2)&&match(r-t,d/2)&&close(l)&&close(r)&&!close(t)&&subdivision(l,t,r)
      &&returns(i-1,-1,d)&&returns(i+1,1,d))continue
    points.push(t);confidence.push(values[i])
    if(match(r-t,2*d)&&returns(i,-1,d)&&returns(i+1,1,d)){
      const mid=(t+r)/2
      const vote=support(mid)
      if(vote>=Math.max(.32,.33*(support(t)+support(r)))){
        points.push(mid);confidence.push(Math.min(.55,vote*.52))
      }
    }
  }
  return {points,confidence}
}
