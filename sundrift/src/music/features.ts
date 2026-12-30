import { run, stage } from './pass.ts'
import { clamp, lerp, TAU } from '../math.ts'
import { BANDS, SPECTRA_PER_SECOND } from '../spectrum.ts'
import { HZ, normalize, soften, blur } from './curves.ts'

const SIZE=2048
const K=SIZE>>1
const COPIES=HZ/SPECTRA_PER_SECOND
const reversal=new Uint16Array(SIZE)
const hann=new Float32Array(SIZE)
const sin=new Float32Array(K),cos=new Float32Array(K)
for(let i=0;i<SIZE;i++){
  reversal[i]=(reversal[i>>1]>>1)|((i&1)*K)
  hann[i]=.5-.5*Math.cos(TAU*i/(SIZE-1))
  if(i<K){sin[i]=-Math.sin(TAU*i/SIZE);cos[i]=Math.cos(TAU*i/SIZE)}
}

/** Centered Hann transform with shared tables and no allocations per butterfly. */
class Spectrum {
  real=new Float32Array(SIZE)
  imag=new Float32Array(SIZE)
  amplitude=new Float32Array(K)
  transform(signal:Float32Array,center:number){
    const {real:re,imag:im,amplitude:mag}=this
    for(let i=0;i<SIZE;i++){
      re[reversal[i]]=(signal[center+i-K]||0)*hann[i]
      im[i]=0
    }
    for(let length=2;length<=SIZE;length*=2){
      const half=length>>1,step=SIZE/length
      for(let base=0;base<SIZE;base+=length){
        for(let i=base,j=base+half,w=0;i<base+half;i++,j++,w+=step){
          const x=re[j]*cos[w]-im[j]*sin[w],y=im[j]*cos[w]+re[j]*sin[w]
          re[j]=re[i]-x;im[j]=im[i]-y
          re[i]+=x;im[i]+=y
        }
      }
    }
    for(let i=0;i<K;i++)mag[i]=Math.sqrt(re[i]*re[i]+im[i]*im[i])*(4/SIZE)
    return mag
  }
}

function* timeDomain(pcm:Float32Array,sampleRate:number) {
  const n=Math.max(1,Math.ceil(pcm.length*HZ/sampleRate))
  const low=new Float32Array(n), body=new Float32Array(n), high=new Float32Array(n), full=new Float32Array(n)
  const lowCoef=1-Math.exp(-TAU*168/sampleRate),midCoef=1-Math.exp(-TAU*2050/sampleRate)
  let lo=0, sub=0, mid=0
  let seed=127
  for(let k=0,pos=0;k<n;k++){
    if((k&1023)===0)yield k/n
    const end=Math.min(pcm.length,Math.round((k+1)*sampleRate/HZ))
    const count=Math.max(1,end-pos)
    let e=0,b=0,m=0,h=0
    for(;pos<end;pos++){
      const value=pcm[pos]
      lo+=lowCoef*(value-lo)
      sub+=lowCoef*(lo-sub)
      mid+=midCoef*(value-mid)
      e+=value*value;b+=sub*sub;m+=(mid-sub)*(mid-sub);h+=(value-mid)*(value-mid)
    }
    full[k]=Math.sqrt(e/count)
    low[k]=Math.sqrt(b/count)
    body[k]=Math.sqrt(m/count)
    high[k]=Math.sqrt(h/count)
    seed=(Math.imul(seed,31)+Math.round(e*723))|0
  }
  const bass=normalize(low), sparkle=normalize(high),mids=normalize(body)
  const energy=normalize(soften(full,.18,.055))
  const flux=new Float32Array(n)
  function rises(a:Float32Array,weight:number) {
    let floor=0
    for(let i=0;i<n;i++) {
      flux[i]+=weight*Math.max(0,a[i]-floor)
      floor+=(a[i]-floor)*(a[i]>floor?.36:.18)
    }
  }
  rises(bass,.51);rises(mids,.22);rises(sparkle,.38)
  const onset=normalize(flux,.988)
  return {seed,energy,bass:soften(bass,.65,.14),sparkle:soften(sparkle,.5,.16),
    loudness:normalize(full,.993),mids,onset:soften(onset,.97,.4)}
}

const VOICES=6
const REST=VOICES-1
/** Track the predominant melodic register, with an explicit unvoiced state.
 * The path can cross a short rest without treating silence as a low note. */
function pitchPath(pitches:Float32Array,salience:Float32Array,voicing:Float32Array) {
  const frames=voicing.length
  const back=new Uint8Array(frames*VOICES)
  let prev=new Float32Array(VOICES),current=new Float32Array(VOICES)
  for(let f=0;f<frames;f++){
    const k=f*VOICES
    for(let j=0;j<VOICES;j++){
      const note=pitches[k+j]
      if(j!==REST&&!note){current[j]=-1e8;continue}
      const support=j===REST?.81-voicing[f]:salience[k+j]*(.21+.79*voicing[f])
      let best=-1e9,winner=0
      for(let i=0;i<VOICES;i++){
        const jump=Math.abs(note-(pitches[k-VOICES+i]||0))
        const cost=f===0?0:j===REST&&i===REST?0:i===REST||j===REST?.49:
          .07*Math.min(11,jump)+.43*Math.min(1,jump/3)+.33*(jump>10?1:0)
        if(prev[i]-cost>best){best=prev[i]-cost;winner=i}
      }
      back[k+j]=winner
      current[j]=support+best
    }
    const swap=prev;prev=current;current=swap
  }
  const register=new Float32Array(frames),confidence=new Float32Array(frames)
  let idx=prev.indexOf(Math.max(...prev))
  for(let f=frames-1;f>=0;f--){
    const k=f*VOICES
    register[f]=pitches[k+idx]
    confidence[f]=idx===REST?0:voicing[f]*salience[k+idx]
    idx=back[k+idx]
  }
  // Weighted local averages on both sides give a pitch trend in semitones.
  const contour=new Float32Array(frames)
  const smoothPitch=new Float32Array(frames)
  for(let f=0;f<frames;f++){
    let left=0,right=0,a=0,b=0
    for(let j=Math.max(0,f-14);j<=Math.min(frames-1,f+14);j++){
      const w=confidence[j]
      if(j<=f){a+=w;left+=register[j]*w}
      if(j>=f){b+=w;right+=register[j]*w}
    }
    if(a+b>1.3)smoothPitch[f]=(left+right)/(a+b)
    if(a>1.8&&b>1.8)contour[f]=Math.tanh((right/b-left/a)/5.8)*Math.min(1,Math.min(a,b)*.24)
  }
  return {register:smoothPitch,voicing:confidence,contour:blur(contour,2)}
}

type SpectralTap={add(frame:number,magnitude:Float32Array):void}
function* tonal(pcm:Float32Array,rate:number,tap?:SpectralTap) {
  const fft=new Spectrum()
  const frames=Math.max(1,Math.ceil(pcm.length*SPECTRA_PER_SECOND/rate))
  const bin=rate/SIZE
  const chroma=new Float32Array(12*frames),bands=new Float32Array(BANDS.length*frames)
  const centroid=new Float32Array(frames),flux=new Float32Array(frames),roughness=new Float32Array(frames)
  const pitches=new Float32Array(frames*VOICES),salience=new Float32Array(frames*VOICES)
  const voicing=new Float32Array(frames)
  const last=new Float32Array(K)
  const band=new Uint8Array(K)
  let b=0
  for(let j=0;j<K;j++){
    if(b+1<BANDS.length&&bin*j>Math.sqrt(BANDS[b]*BANDS[b+1]))b++
    band[j]=b
  }
  for(let f=0;f<frames;f++){
    if((f&15)===0)yield .93*f/frames
    const mag=fft.transform(pcm,Math.round(f*rate/SPECTRA_PER_SECOND))
    tap?.add(f,mag)
    let max=.00001,energy=.000001,power=0,cent=0,change=0
    for(let j=4;j<K;j++){
      const a=mag[j]
      bands[f*BANDS.length+band[j]]+=a*a
      energy+=a;power+=a*a;cent+=j*a
      const val=Math.log1p(a*170)
      change+=Math.max(0,val-last[j])
      last[j]=val
      if(a>max)max=a
    }
    flux[f]=change
    centroid[f]=clamp(Math.log2(1+cent*bin/energy/175)/4.3)
    const cap=max*.061
    const base=f*VOICES
    let peakPower=0,close=0,prevNote=-1e3,prevStrength=0
    for(let j=8;j<K-1;j++){
      const a=mag[j]
      if(a<cap||a<mag[j-1]||a<=mag[j+1])continue
      const offset=clamp(.5*(mag[j-1]-mag[j+1])/(mag[j-1]-2*a+mag[j+1]||1),-.5,.5)
      const hz=bin*(j+offset)
      const note=69+12*Math.log2(hz/440)
      const strength=Math.sqrt(a/max)
      peakPower+=a*a
      // Adjacent strong peaks occupying a shared critical band add roughness.
      const separation=(note-prevNote)
      if(separation>.21&&separation<2.1)close+=strength*prevStrength*(1-separation/2.1)
      prevNote=note;prevStrength=strength
      if(hz<57||hz>2450)continue
      const pc=(Math.floor(note)+120)%12,frac=note-Math.floor(note)
      chroma[12*f+pc]+=strength*(1-frac)
      chroma[12*f+(pc+1)%12]+=strength*frac
      if(hz<91||hz>1550)continue
      let score=strength
      for(let k=2;k<=5;k++){
        const center=Math.round((j+offset)*k)
        if(center>=K-2)break
        const part=Math.max(mag[center-1],mag[center],mag[center+1])
        score+=.53*Math.sqrt(part/max)/k
      }
      // Bass and very high overtones compete only with strong tonal evidence.
      score*=.69+.38*clamp((note-41)/17)
      if(note>85)score*=.82
      for(let k=0;k<REST;k++){
        if(score<=salience[base+k])continue
        for(let z=REST-1;z>k;z--){
          salience[base+z]=salience[base+z-1]
          pitches[base+z]=pitches[base+z-1]
        }
        salience[base+k]=score
        pitches[base+k]=note
        break
      }
    }
    roughness[f]=clamp(close*.72)
    const peakRatio=peakPower/(power+1e-8)
    const reference=salience[base]
    voicing[f]=clamp((peakRatio-.095)*2.1)*clamp(reference*1.21)*clamp(max/.0031)
    if(reference>0)for(let k=0;k<REST;k++)salience[base+k]/=reference
    let total=.000001
    for(let i=f*12;i<f*12+12;i++)total+=chroma[i]
    for(let i=f*12;i<f*12+12;i++)chroma[i]/=total
  }
  const spectrum=new Float32Array(bands.length)
  const broadband=Math.max(.00001,Math.sqrt(bands.reduce((a,x)=>Math.max(a,x),0)))
  for(let j=0;j<BANDS.length;j++){
    yield .93+.06*j/BANDS.length
    const col=new Float32Array(frames)
    for(let f=0;f<frames;f++)col[f]=Math.sqrt(bands[f*BANDS.length+j])
    const norm=Math.max(col.slice().sort()[Math.floor((frames-1)*.985)],.015*broadband)
    let level=0
    for(let f=0;f<frames;f++){
      const val=Math.sqrt(clamp(col[f]/norm))
      level+=(val-level)*(val>level?.88:.38)
      spectrum[f*BANDS.length+j]=level
    }
  }
  return {spectrum,chroma,roughness,centroid:blur(centroid,1),flux:normalize(flux,.976),
    ...pitchPath(pitches,salience,voicing)}
}

export function* featureSteps(pcm:Float32Array,sampleRate:number,tap?:SpectralTap) {
  const time=yield* stage(timeDomain(pcm,sampleRate),0,.1)
  const freq=yield* stage(tonal(pcm,sampleRate,tap),.1,.98)
  const n=time.onset.length
  const up=(src:Float32Array)=>Float32Array.from({length:n},(_,i)=>{
    const x=i/COPIES,j=Math.floor(x)
    return lerp(src[j]||0,src[Math.min(src.length-1,j+1)]||0,x-j)
  })
  return {...time,duration:pcm.length/sampleRate,chroma:freq.chroma,spectrum:freq.spectrum,
    roughness:up(freq.roughness),centroid:up(freq.centroid),flux:up(freq.flux),
    register:up(freq.register),voicing:up(freq.voicing),contour:up(freq.contour)}
}

export function features(...params:Parameters<typeof featureSteps>){return run(featureSteps(...params))}
export type Features=ReturnType<typeof features>
