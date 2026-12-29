import type { Plan } from './terrain.ts'
import { clamp } from './math.ts'
import { indexAt, sample } from './music/curves.ts'
import { features } from './music/features.ts'
import { context } from './music/context.ts'
import type { Evidence } from './music/beat-model.ts'
import { choosePulse } from './music/tracker.ts'
import { pulses } from './music/pulse.ts'
import { measures } from './music/measure.ts'
import { structure } from './music/structure.ts'

export { HZ, sample, average } from './music/curves.ts'
export type { Passage, Phrase, Cue } from './music/structure.ts'
export type { Meter, Bar } from './music/measure.ts'

/** The recording is analyzed once, entirely offline, before a ride can start.
 * Return only the features needed by the game. FFT working arrays, temporary
 * summaries and the input waveform need not travel across the worker boundary. */
export function analyze(pcm:Float32Array,rate:number,evidence?:Evidence) {
  if(!(rate>0&&Number.isFinite(rate))||!pcm.length)throw new Error('Empty or invalid recording')
  const f=features(pcm,rate)
  const {pulse:p,path,quality,agreement,guide}=choosePulse(f,pulses(f),evidence)
  const c=context(f)
  const m=measures(f,p,c,evidence)
  const s=structure(f,c,p,m,!!evidence)
  const {duration,seed,energy,bass,mids,sparkle,centroid,roughness,onset,spectrum,flux,
    chroma,register,voicing,contour}=f
  return {duration,seed,energy,bass,mids,sparkle,centroid,roughness,onset,spectrum,flux,
    chroma,register,voicing,contour,...p,...m,...s,
    tracking:{path,quality,agreement,neural:!!evidence,
      supportedBeats:guide?.times??new Float32Array(0),supportedBars:guide?.downbeats??new Float32Array(0)}}
}
export type Chart=ReturnType<typeof analyze>&{plan?:Plan;scenerySeed?:number}

export function beatIndex(beats:Float32Array,t:number) {
  return Math.min(beats.length-2,indexAt(beats,t))
}
export function rhythm(chart:Chart,t:number) {
  const {beats,downbeats}=chart
  const index=beatIndex(beats,t)
  const prev=beats[index],next=beats[index+1]
  const period=Math.max(.01,next-prev)
  const nearest=t-prev<next-t?index:index+1
  const phase=clamp((t-prev)/period)
  const bar=indexAt(downbeats,t)
  const strong=downbeats.length&&t>=downbeats[bar]?
    Math.exp(-(t-downbeats[bar])*9)*chart.bars[bar].meter.confidence:0
  const confidence=chart.tempo[Math.min(index,chart.tempo.length-1)].confidence
  return {index,nearest,period,phase,distance:Math.abs(t-beats[nearest]),
    pulse:Math.exp(-phase*7.8),strong,confidence,hit:sample(chart.onset,t),
    bass:sample(chart.bass,t),energy:sample(chart.energy,t),sparkle:sample(chart.sparkle,t),
    tension:sample(chart.tension,t),release:sample(chart.release,t),
    anticipation:sample(chart.anticipation,t),contour:sample(chart.contour,t)}
}
export type Rhythm=ReturnType<typeof rhythm>
