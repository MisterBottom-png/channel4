import { clamp, lerp } from '../math.ts'
import { BANDS, SPECTRA_PER_SECOND } from '../spectrum.ts'
import type { Features } from './features.ts'
import { average, blur, HZ, percentile } from './curves.ts'

/** One description every 160 ms. Use several window lengths so changes in
 * harmony, orchestration, pulse density and overall level can occur separately. */
export const STRIP=4/SPECTRA_PER_SECOND
const PITCH=12
const TIMBRE=PITCH+12
const DIM=TIMBRE+BANDS.length
export type Summary=Float32Array

function describe(f:Features,t:number) {
  const d=new Float32Array(DIM)
  const a=(v:Float32Array)=>average(v,t,t+STRIP)
  d[0]=a(f.energy)
  d[1]=a(f.bass)
  d[2]=a(f.mids)
  d[3]=a(f.sparkle)
  d[4]=a(f.centroid)
  d[5]=a(f.roughness)
  d[6]=a(f.flux)
  d[7]=a(f.onset)
  d[8]=a(f.voicing)
  d[9]=clamp((a(f.register)-58)/24,-1,1)*d[8]
  d[10]=a(f.contour)*d[8]
  d[11]=a(f.loudness)
  const from=Math.round(t*SPECTRA_PER_SECOND)
  const to=Math.min(f.chroma.length/12,Math.round((t+STRIP)*SPECTRA_PER_SECOND))
  for(let i=from;i<to;i++){
    for(let k=0;k<12;k++)d[PITCH+k]+=f.chroma[i*12+k]/(to-from)
    for(let k=0;k<BANDS.length;k++)d[TIMBRE+k]+=f.spectrum[i*BANDS.length+k]/(to-from)
  }
  return d
}

export function intensity(v:Summary) {
  return .34*v[0]+.21*v[1]+.14*v[3]+.15*v[6]+.09*v[7]+.07*v[11]
}

function harmony(a:Summary,b:Summary) {
  let dot=0,aa=0,bb=0
  for(let i=PITCH;i<TIMBRE;i++){
    dot+=a[i]*b[i]
    aa+=a[i]*a[i];bb+=b[i]*b[i]
  }
  return aa*bb>1e-10?Math.sqrt(clamp(1-dot/Math.sqrt(aa*bb))):0
}

/** Two adjacent neighbourhoods compared in several complementary spaces. */
export function difference(a:Summary,b:Summary) {
  let spectrum=0
  for(let i=TIMBRE;i<DIM;i++)spectrum+=(a[i]-b[i])**2
  const delta=(i:number)=>Math.abs(a[i]-b[i])
  const energy=delta(0)+.64*delta(1)+.52*delta(2)+.55*delta(3)+.58*delta(11)
  const texture=delta(4)+.51*delta(5)+.78*delta(6)+.82*delta(7)+.42*delta(8)
  const melodic=.34*delta(9)+.16*delta(10)+.67*harmony(a,b)*(.16+.84*Math.max(a[8],b[8]))
  return .49*energy+.46*texture+.85*melodic+1.71*Math.sqrt(spectrum/BANDS.length)
}

export function atStrip(data:Float32Array,t:number) {
  const v=clamp(t/STRIP,0,data.length-1)
  const i=Math.floor(v)
  return lerp(data[i],data[Math.min(data.length-1,i+1)],v-i)
}

export function context(f:Features) {
  const n=Math.max(1,Math.ceil(f.duration/STRIP))
  const frames=Array.from({length:n},(_,i)=>describe(f,i*STRIP))
  const sums=[new Float64Array(DIM)]
  for(let i=0;i<n;i++){
    const row=new Float64Array(DIM)
    for(let k=0;k<DIM;k++)row[k]=frames[i][k]+sums[i][k]
    sums.push(row)
  }
  function summary(start:number,end:number) {
    const a=clamp(Math.round(start/STRIP),0,n-1)
    const b=clamp(Math.round(end/STRIP),a+1,n)
    const out=new Float32Array(DIM)
    for(let j=0;j<DIM;j++)out[j]=(sums[b][j]-sums[a][j])/(b-a)
    return out
  }
  const quick=new Float32Array(n),medium=new Float32Array(n),long=new Float32Array(n)
  const novelty=new Float32Array(n),movement=new Float32Array(n),cadence=new Float32Array(n)
  const harmonicChange=new Float32Array(n),bassRise=new Float32Array(n),drive=new Float32Array(n)
  const boost=new Float32Array(n),contrast=new Float32Array(n)
  for(let i=1;i<n;i++){
    const t=i*STRIP
    const a=summary(t-.8,t),b=summary(t,t+.8)
    const c=summary(t-2.24,t),d=summary(t,t+2.24)
    const e=summary(t-5.6,t),g=summary(t,t+5.6)
    const size=Math.min(t,f.duration-t)
    quick[i]=difference(a,b)*clamp(size/.8)
    medium[i]=difference(c,d)*clamp(size/1.6)
    long[i]=difference(e,g)*clamp(size/3)
    movement[i]=intensity(d)-intensity(c)
    bassRise[i]=d[1]-c[1]
    drive[i]=intensity(b)
    harmonicChange[i]=harmony(a,b)*(.09+.91*Math.min(a[8],b[8]))
    contrast[i]=Math.abs(movement[i])+.22*Math.abs(bassRise[i])+.14*Math.abs(a[6]-b[6])
    // Accents after a breath and cadential changes of tonal focus.
    const breath=intensity(summary(t-.93,t-.33))-intensity(summary(t-.32,t))
    cadence[i]=clamp(2.15*Math.max(0,breath)+harmonicChange[i]*.72+.44*Math.max(0,d[8]-c[8]))
    novelty[i]=.17*quick[i]+.45*medium[i]+.38*long[i]+contrast[i]*.76
    boost[i]=clamp(1.48*movement[i]+.53*bassRise[i]+.29*(d[6]-c[6])+.51*Math.max(0,breath))
  }
  drive[0]=drive[1]||intensity(frames[0])
  const local=blur(novelty,Math.round(4.32/STRIP))
  const floor=percentile(novelty,.53)
  const top=percentile(novelty,.96)
  const strength=novelty.map((v,i)=>clamp((v-.41*local[i]-.37*floor)/Math.max(.26,top-.78*floor)))
  const texture=quick.map((v,i)=>clamp(.65*v+.4*medium[i]))
  const growth=new Float32Array(n)
  for(let i=0;i<n;i++){
    const t=i*STRIP
    const now=summary(t-.53,t+.43)
    const old=summary(t-3.68,t-1.1)
    const rise=intensity(now)-intensity(old)
    const climb=Math.max(0,now[10])+.58*Math.max(0,now[9]-old[9])
    const denser=Math.max(0,now[7]-old[7])+.62*Math.max(0,now[6]-old[6])
    // Tension is a perceptual estimate. Rising pitch/energy, instability,
    // a busier pulse and roughness contribute independently of volume.
    const active=clamp(now[0]*2.7+now[2]*1.4)
    growth[i]=active*clamp(.22*drive[i]+.15*now[4]+.16*now[5]+.16*now[7]+
      .19*harmonicChange[i]+.20*climb+.43*denser+.57*Math.max(0,rise))
  }
  const stress=blur(growth,2)
  const tension=Float32Array.from({length:f.onset.length},(_,i)=>atStrip(stress,i/HZ))
  const resolution=stress.map((_,i)=>{
    const t=i*STRIP
    const before=average(tension,t-1.88,t-.11)
    const after=average(tension,t+.21,t+1.62)
    const relief=clamp(2.19*(before-after)+.61*Math.max(0,-movement[i]))
    const arrival=boost[i]*(.52+.71*before)
    return clamp(Math.max(relief,arrival)*(.62+.38*strength[i]))
  })
  return {summary,novelty,texture,harmonicChange,movement,bassRise,drive,cadence,strength,boost,
    tension,resolution}
}
export type Context=ReturnType<typeof context>
