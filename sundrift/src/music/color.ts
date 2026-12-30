/** Shared features for multi-label sound activity. All observations have
 * the pitch bank's original, centered 40 ms clock. Each column has a
 * bounded range, quantized exactly once. No running song normalization,
 * no full sequence of network activations retained across inference tiles. */
import { clamp } from '../math.ts'
import { HARMONICS as H, MELS, OPTIONS, SOURCES, type Field } from './field.ts'
import type { Peaks } from './peaks.ts'
import type { Strand } from './streams.ts'

export const GLOBAL=56, LOCAL=32, COLOR=GLOBAL+LOCAL*SOURCES
export const FAMILIES=['bass','guitar','piano','synth','strings','singing','speech','other'] as const
export type Family=typeof FAMILIES[number]
export type Shape=Pick<Peaks,'tone'|'steady'|'attack'|'residue'|'maximum'>
export const pack=(v:number)=>Math.round(127*clamp(v,-1,1))

function envelope(power:Float32Array,f:number){
  const v=power[f]
  if(v<1e-6)return 0
  let sum=0,count=0
  for(let j=Math.max(f-9,0);j<=Math.min(power.length-1,f+9);j++)if(power[j]){
    sum+=Math.log(power[j]);count++
  }
  return count?(Math.log(v)-sum/count)/2:0
}

export function* colorSteps(field:Field,p:Shape,lines:Strand[]){
  if(!field.mel||lines.length!==SOURCES)throw Error('Missing timbre observations')
  const n=field.count,mel=field.mel
  const out=new Int8Array(COLOR*n)
  const {spectrum}=field
  for(let f=0;f<n;f++){
    if((f&255)===0)yield f/n
    const base=COLOR*f,b=MELS*f
    if(!p.maximum[f])continue
    out.set(mel.subarray(b,b+MELS),base)
    let k=base+MELS
    out[k++]=pack(p.steady[f]);out[k++]=pack(p.attack[f]);out[k++]=pack(p.residue[f]);out[k++]=pack(p.tone[f])
    out[k++]=pack(envelope(p.maximum,f))
    const prev=Math.max(0,f-2),next=Math.min(n-1,f+2)
    // Envelope motion and three broad regions of articulatory change.
    let up=0,down=0,contrast=0,top=0
    for(let i=0;i<MELS;i++){
      const delta=mel[MELS*next+i]-mel[MELS*prev+i]
      up+=Math.max(0,delta);down-=Math.min(0,delta)
      contrast+=Math.abs(mel[b+i]);top+=i*mel[b+i]
    }
    out[k++]=pack(up/760);out[k++]=pack(down/760)
    out[k++]=pack(contrast/1600);out[k++]=pack(top/20000)
    for(let l=0;l<3;l++){
      let m=0,d=0
      const start=l===0?0:l===1?10:21,end=l===0?10:l===1?21:40
      for(let j=start;j<end;j++){
        m+=mel[b+j];d+=mel[MELS*next+j]-mel[MELS*prev+j]
      }
      out[k++]=pack(m/((end-start)*54));out[k++]=pack(d/((end-start)*46))
    }
    let count=0
    for(let l=0;l<SOURCES;l++){
      const v=lines[l],pitch=v.pitch[f],i=v.sample[f]
      if(i<0||!pitch)continue
      count++
      const key=f*OPTIONS+i
      let q=base+GLOBAL+l*LOCAL
      // Harmonic envelope and how that envelope is moving on this line,
      // not merely energy at a fixed spectral bin.
      for(let j=0;j<H;j++)out[q++]=pack(spectrum[H*key+j]/255)
      const same=(z:number)=>v.sample[z]>=0&&Math.abs(v.pitch[z]-pitch)<1.9
      const left=same(prev)?prev*OPTIONS+v.sample[prev]:key
      const right=same(next)?next*OPTIONS+v.sample[next]:key
      for(let j=0;j<H;j++)out[q++]=pack((spectrum[H*right+j]-spectrum[H*left+j])/185)
      out[q++]=127
      out[q++]=pack((pitch-62)/37)
      out[q++]=pack(v.presence[f]);out[q++]=pack(v.confidence[f])
      out[q++]=pack(field.strength[key]);out[q++]=pack(field.energy[key]/255)
      out[q++]=pack((field.energy[right]-field.energy[left])/144)
      let total=0,m=0,mean=0,variance=0,turns=0,last=0,flow=0
      for(let j=Math.max(0,f-8);j<=Math.min(n-1,f+8);j++){
        total++
        if(!same(j)){last=0;continue}
        const d=v.pitch[j]-pitch
        m++;mean+=d;variance+=d*d
        if(j>0&&same(j-1)){
          const slope=v.pitch[j]-v.pitch[j-1]
          if(slope*last<-.00045)turns++
          last=slope;flow+=Math.abs(slope)
        }
      }
      out[q++]=pack(m/total)
      out[q++]=pack(mean/m)
      out[q++]=pack(Math.sqrt(Math.max(0,variance/m-(mean/m)**2))/.65)
      out[q++]=pack(turns/8);out[q++]=pack(flow*3/m)
      out[q++]=pack(same(prev)?pitch-v.pitch[prev]:0)
      out[q++]=pack(same(next)?v.pitch[next]-pitch:0)
      out[q++]=pack(same(f-4)?pitch-v.pitch[f-4]:0)
      out[q++]=pack(same(f+4)?v.pitch[f+4]-pitch:0)
    }
    out[k]=pack(count/SOURCES)
  }
  return out
}
