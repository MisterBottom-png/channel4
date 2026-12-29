import { randomStream } from '../src/math.ts'

/** Numerical test signals with explicit event annotations. No reference music
 * or file metadata are supplied to the analyzer. */
interface Segment {
  meter:number
  bpm:number
  bars:number
  secondary?:number[]
}
export function accentSignal(segments:Segment[],pickup=2,complex=true){
  const sr=12000,rnd=randomStream(514)
  const beats:number[]=[],bars:number[]=[],strength:number[]=[]
  let t=.057
  for(let i=0;i<pickup;i++){beats.push(t);strength.push(.34);t+=60/segments[0].bpm}
  for(const s of segments)for(let j=0;j<s.bars;j++) {
    bars.push(t)
    for(let i=0;i<s.meter;i++){
      beats.push(t)
      strength.push(i===0?1:s.secondary?.includes(i)?.71:.43)
      t+=60/s.bpm
    }
  }
  const samples=new Float32Array(Math.round(t*sr))
  function hit(time:number,str:number,freq:number){
    for(let i=0;i<sr*.086;i++){
      const d=i/sr
      const k=Math.round(time*sr)+i
      if(k<samples.length)samples[k]+=str*(.84*Math.sin(Math.PI*2*d*freq)+.23*(rnd()-.5))*Math.exp(-34*d)
    }
  }
  for(const [i,t] of beats.entries()){
    const s=strength[i]
    hit(t,s,s>.78?95:138)
    if(complex){
      const dur=beats[i+1]-t||.4
      hit(t+dur*.5,.135+.16*rnd(),2300)
      if(i%5===1)hit(t+dur*.75,.132,400)
      if(i%3===0)hit(t+dur*.24,.092,950)
    }
  }
  return {samples,sr,beats,bars}
}

export function variableSignal(tempo:(t:number)=>number,duration=50){
  const sr=12000
  const samples=new Float32Array(sr*duration)
  const rnd=randomStream(2582)
  function hit(sec:number,strength:number,roll=89){
    const at=Math.round(sec*sr)
    for(let i=0;i<sr*.091&&i+at<samples.length;i++){
      const dt=i/sr
      samples[at+i]+=strength*Math.exp(-dt*38)*(.87*Math.sin(dt*roll*Math.PI*2)+.27*(rnd()-.5))
    }
  }
  const beats:number[]=[]
  for(let i=0,t=.071;t<duration;i++){
    const period=60/tempo(t)
    const scale=t<duration*.36?.35:1
    hit(t,i%5===0?scale:scale*.82)
    beats.push(t)
    hit(t+period*.5,scale*.241,440)
    if(i%7===2)hit(t+period*.75,scale*.119,2000)
    t+=period
  }
  return {samples,sr,beats}
}
