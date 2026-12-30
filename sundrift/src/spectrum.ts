import { clamp, lerp } from './math.ts'

/** One world-space resonator per frequency, sampled at 25 frames per second.
 * The frames are centred on the same clock that drives the physics. */
export const BANDS=[50,75,100,150,200,275,375,525,700,925,1250,1700,2300,3100,4150,5350]
export const SPECTRA_PER_SECOND=25
const N=BANDS.length

export function readSpectrum(spectrum:Float32Array|undefined,time:number,out:Float32Array) {
  if(!spectrum?.length)return out.fill(0)
  const x=clamp(time*SPECTRA_PER_SECOND,0,spectrum.length/N-1)
  const i=Math.floor(x)
  const a=i*N,b=Math.min(a+N,spectrum.length-N)
  for(let j=0;j<N;j++) out[j]=lerp(spectrum[a+j],spectrum[b+j],x-i)
  return out
}
