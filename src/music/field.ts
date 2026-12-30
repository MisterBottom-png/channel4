/** Multi-pitch observations at the unchanged 25 Hz frame centres.
 * Candidates are never audio. Preserve the measured fundamentals before
 * smoothing and keep upper-partial alternatives in a separate bank. */
import { clamp } from '../math.ts'
import { CANDIDATES, type ObservePeaks } from './peaks.ts'
import { spatialPosition } from './spatial.ts'

export const HARMONICS=8,SOURCES=4,OPTIONS=CANDIDATES+3,MELS=40
export interface Field {
  count:number
  /** Absolute frequency, relative salience and relative partial level. */
  frequency:Float32Array;strength:Float32Array;energy:Uint8Array
  /** Eight peak amplitudes per hypothesis, root-compressed. */
  spectrum:Uint8Array;position?:Int8Array
  /** Optional level-referenced mel energy for the activity model. */
  mel?:Int8Array
}
export const noteNumber=(hz:number)=>hz?69+12*Math.log2(hz/440):0
export const noteFrequency=(midi:number)=>midi?440*2**((midi-69)/12):0

function melReader(hz:number,k:number){
  const lo=Math.log1p(40/700),hi=Math.log1p(Math.min(k*hz,5750)/700)
  const indices=new Int16Array(k),weights=new Float32Array(k)
  const sums=new Float32Array(MELS+2)
  for(let i=0;i<k;i++){
    const p=clamp((Math.log1p(i*hz/700)-lo)/(hi-lo))*(MELS+1)
    indices[i]=Math.min(MELS,Math.floor(p))
    weights[i]=p-indices[i]
  }
  return (dest:Int8Array,index:number,mag:Float32Array,top:number)=>{
    sums.fill(0)
    for(let i=2;i<k;i++){
      const e=mag[i]*mag[i],at=indices[i]
      sums[at]+=e*(1-weights[i]);sums[at+1]+=e*weights[i]
    }
    const base=index*MELS
    const floor=top*top*1e-8
    let mean=0
    for(let i=1;i<=MELS;i++)mean+=sums[i]=10*Math.log10(floor+sums[i])
    mean/=MELS
    for(let i=0;i<MELS;i++)dest[base+i]=clamp(Math.round(2*(sums[i+1]-mean)),-127,127)
  }
}

/** Hann peak interpolation permits a more accurate fundamental estimate
 * from partials with distinct maxima even if the first partials coalesce.
 * A third or fifth alone is insufficient. */
export function harmonicField(count:number,rate:number,pan?:Int8Array,mel=false){
  const step=rate/2048,k=1024
  const frequency=new Float32Array(count*OPTIONS),strength=frequency.slice()
  const energy=new Uint8Array(frequency.length)
  const spectrum=new Uint8Array(frequency.length*HARMONICS)
  const position=pan?new Int8Array(frequency.length):undefined
  const data:Field={count,frequency,strength,energy,spectrum,position,mel:mel?new Int8Array(count*MELS):undefined}
  const read=mel?melReader(step,k):undefined
  const observe:ObservePeaks=(i,m,x,v,notes,weights,amplitudes,top,tone)=>{
    if(data.mel)read!(data.mel,i,m,top)
    if(tone<.015)return
    const src=i*CANDIDATES,off=i*OPTIONS,limit=off+OPTIONS
    const best=weights[src]
    if(!best)return
    let end=off
    for(let q=src;q<src+CANDIDATES&&notes[q];q++){
      frequency[end]=noteFrequency(notes[q])
      strength[end]=weights[q]/best
      energy[end++]=Math.round(255*clamp(Math.sqrt(amplitudes[q]/top)))
    }
    function nearest(bin:number,margin:number){
      const center=Math.round(bin)
      let hit=0
      for(let j=center-1;j<=center+1;j++){
        if(j>=k-2||j<4||!x[j])continue
        const d=Math.abs(bin-x[j])
        if(d<margin){hit=j;margin=d}
      }
      return hit
    }
    // A submultiple needs at least three mutually supporting partials,
    // with an odd component and no single partial carrying the vote.
    let trials=0
    const last=Math.min(k-2,Math.ceil(3120/step))
    for(let j=12;j<last&&trials<34;j++){
      if(!x[j]||v[j]<.32)continue
      trials++
      for(let d=2;d<=3;d++){
        const base=x[j]/d
        if(base*step<46||base*step>1250)continue
        const second=nearest(base*(d+1),.29+.004*base*(d+1))
        if(!second||v[second]<.25)continue
        let close=false
        for(let l=off;l<end;l++)if(Math.abs(frequency[l]-base*step)<base*step*.014){
          close=true;break
        }
        if(close)continue
        let power=0,bin=0,hits=0,greatest=0,even=0,odd=0
        for(let h=2;h<=HARMONICS;h++){
          const hit=h===d?j:h===d+1?second:nearest(h*base,.29+.004*h*base)
          if(!hit||v[hit]<.21)continue
          const amount=v[hit]
          bin+=amount*x[hit]/h;power+=amount;hits++
          greatest=Math.max(greatest,amount)
          if(h%2)odd+=amount
          else even+=amount
        }
        if(hits<3||power-greatest<.56||Math.min(even,odd)<.32)continue
        const score=(.44*power+.18*Math.min(even,odd))/best
        const f=step*bin/power
        let at=limit-1
        for(let l=off+CANDIDATES;l<limit;l++)if(Math.abs(frequency[l]-f)<.015*f){at=l;break}
        if(score<=strength[at])continue
        while(at>off+CANDIDATES&&score>strength[at-1]){
          frequency[at]=frequency[at-1];strength[at]=strength[at-1];at--
        }
        frequency[at]=f;strength[at]=score
      }
    }
    for(let l=off;l<limit;l++){
      const hz=frequency[l]
      if(!hz)continue
      const bin=hz/step
      let balance=0,power=0
      for(let d=1;d<=HARMONICS&&bin*d<k-2;d++){
        const f=bin*d
        const j=nearest(f,.6+.008*f)
        if(!j)continue
        const amplitude=clamp(m[j]/top)
        spectrum[l*HARMONICS+d-1]=Math.round(255*Math.sqrt(amplitude))
        if(pan&&d*hz<2240){
          balance+=amplitude*spatialPosition(pan,i,d*hz)
          power+=amplitude
        }
      }
      if(position&&power>0)position[l]=Math.round(127*balance/power)
    }
  }
  return {data,observe}
}
