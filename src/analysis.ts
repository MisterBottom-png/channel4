import type { Plan } from './terrain.ts'
import { clamp, lerp, smooth } from './math.ts'
import { indexAt, sample } from './music/curves.ts'
import type { Air } from './music/tiles.ts'
import { peakBank } from './music/peaks.ts'
import { layers } from './music/layers.ts'
import { features } from './music/features.ts'
import { context } from './music/context.ts'
import type { Evidence } from './music/beat-model.ts'
import { choosePulse } from './music/tracker.ts'
import { pulses } from './music/pulse.ts'
import { listening } from './music/listening.ts'
import { performanceGrid } from './music/entrances.ts'
import { beatMix, beatShape, expressivePulse, lockAt, timingMode } from './music/timing.ts'
import { structure } from './music/structure.ts'

export { HZ, sample, average } from './music/curves.ts'
export type { Passage, Phrase, Cue } from './music/structure.ts'
export type { Meter, Bar } from './music/measure.ts'

/** The recording is analyzed once, entirely offline, before a ride can start.
 * Return only the features needed by the game. FFT working arrays, temporary
 * summaries and the input waveform need not travel across the worker boundary. */
export function analyze(pcm:Float32Array,rate:number,evidence?:Evidence,air?:Air) {
  if(!(rate>0&&Number.isFinite(rate))||!pcm.length)throw new Error('Empty or invalid recording')
  const bank=peakBank(Math.ceil(pcm.length*25/rate),rate)
  const f=features(pcm,rate,bank)
  const {expressive,sound}=layers(f,bank.finish(),pcm,rate,air)
  const raw=pulses(f)
  const choice=choosePulse(f,raw,evidence)
  const {quality,agreement,guide}=choice
  const c=context(f)
  const {p,m,timing,rests,decisions}=performanceGrid(f,c,raw,choice,evidence,expressive)
  const path=decisions.some(d=>d.reason==='supported guide'||d.reason==='bar subdivision'||d.reason==='anchored pairs')?'fusion':choice.path
  const s=structure(expressive,c,p,m,!!evidence,timing)
  const {duration,seed,energy,bass,mids,sparkle,centroid,roughness,onset,spectrum,flux,
    chroma,register,voicing,contour}=expressive
  return {duration,seed,energy,bass,mids,sparkle,centroid,roughness,onset,spectrum,flux,
    chroma,register,voicing,contour,...p,...m,...s,...timing,
    listening:{...listening(f,raw,p,m,timing,rests,evidence),layers:sound},
    tracking:{path,quality,agreement,neural:!!evidence,decisions,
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
  const lock=lockAt(chart,t),mode=timingMode(lock)
  const mix=beatMix(lock)
  const expression=chart.expression?sample(chart.expression,t):0
  const barPulse=(i:number)=>{
    if(!chart.bars[i])return 0
    const d=t-downbeats[i]
    return Math.exp(-((d/(d<0?.045:.168))**2))*chart.bars[i].meter.confidence
  }
  const strong=mix*Math.max(barPulse(bar),barPulse(bar+1))
  const level=(i:number)=>chart.tempo[Math.min(i,chart.tempo.length-1)].confidence
  const confidence=lerp(level(index),level(index+1),phase)*mix
  const motion=beatShape(phase)*(t<beats[0]?Math.exp(-(((beats[0]-t)/.042)**2)):1)
  const pulse=expressivePulse(mix,motion,expression)
  return {index,nearest,period,phase,distance:Math.abs(t-beats[nearest]),
    pulse,strong,confidence,lock,mode,expression,beatPulse:motion*mix,
    hit:expressivePulse(mix,sample(chart.onset,t),expression),
    mids:sample(chart.mids,t),bass:sample(chart.bass,t),energy:sample(chart.energy,t),sparkle:sample(chart.sparkle,t),
    tension:sample(chart.tension,t),release:sample(chart.release,t),
    anticipation:sample(chart.anticipation,t),contour:sample(chart.contour,t)}
}
export type Rhythm=ReturnType<typeof rhythm>

/** One visual drive for all renderers. Only the small timing cue on
 * the bolt needs full contrast at very high tempos. In a free passage
 * the value is independent of every property of the navigation grid. */
export function scenePulse(b:Rhythm,reduced=false){
  const active=smooth(.03,.52,b.energy+.46*b.expression)
  const detail=clamp(.65*b.expression+.18*b.energy+.12*b.release+.07*b.anticipation)
  if(reduced)return .14*detail
  const rate=smooth(.292,.388,b.period)
  const tap=(.36+.19*b.confidence)*b.beatPulse+.27*b.strong
  const accent=lerp(.35,1,rate)*tap+.29*b.hit+.11*b.release
  return clamp(lerp(detail,accent,beatMix(b.lock)))*(.33+.67*active)
}
