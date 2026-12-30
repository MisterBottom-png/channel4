import { run, stage } from './pass.ts'
import type { Air } from './tiles.ts'
import type { Features } from './features.ts'
import type { Peaks } from './peaks.ts'
import { activity, lineLevel } from './activity.ts'
import { extend, voiceSteps } from './voices.ts'
import { recognize } from './recognition.ts'
import { partSteps } from './parts.ts'
import { prominence } from './prominence.ts'
import { streamSteps } from './streams.ts'
import type { Field } from './field.ts'
import { harmony } from './harmony.ts'
import { footprintSteps, transientModel } from './hits.ts'
import { normalize } from './curves.ts'

/** One shared spectral observation pass. Retain the old predominant-line
 * descriptors for the existing beat, meter and trained boundary inputs.
 * Use the multiple-path estimate for motion and the expressive gestures. */
export function* layerSteps(f:Features,p:Peaks,pcm:Float32Array,rate:number,air?:Air,field?:Field){
  const n=f.energy.length
  const lines=yield* stage(voiceSteps(p),0,.15)
  const strands=field?yield* stage(streamSteps(field,p.tone),.15,.42):null
  const support=strands?prominence(strands,lines.lead,lines.rival):null
  const {lead,rival}=support??lines
  const {bass}=lines
  // Only gameplay-scale evidence leaves the worker. Pitch candidates,
  // timbral fingerprints and channel positions are short-lived.
  const ensemble=strands&&support?{
    role:support.role,support:support.support,moved:support.moved,
    count:Uint8Array.from({length:p.tone.length},(_,i)=>
      strands.reduce((n,x)=>n+Number(x.presence[i]>.14),0)),
    reliability:Float32Array.from(support.role,(s,i)=>s<0?0:strands[s].confidence[i])
  }:null
  const bassLevel=lineLevel(p,bass),leadLevel=lineLevel(p,lead)
  const leadActivity=activity(lead,leadLevel,f.duration)
  const bassActivity=activity(bass,bassLevel,f.duration)
  yield .46
  const chords=harmony(p,lines)
  yield .49
  const transients=yield* stage(footprintSteps(pcm,rate,air),.49,.77)
  const posterior=field&&strands?yield* stage(recognize(field,p,strands),.77,.91):undefined
  const parts=yield* stage(partSteps(p.tone.length,transients,f.onset,f.duration,posterior,support?.role),.91,.99)
  const highBand=air?normalize(Float32Array.from({length:n},(_,i)=>
    Math.max(air.edge[i*2]??0,air.edge[i*2+1]??0)),.994):null
  const width=air?Float32Array.from({length:p.tone.length},(_,i)=>air.width[i*8]??0):null
  const detail=air&&transientModel()?'shared':'acoustic'
  const sound={hz:25 as const,origin:0,lead,bass,rival,bassLevel,leadLevel,bassActivity,leadActivity,
    parts,ensemble,highBand,highHz:100 as const,width,detail,transients,chords,
    steady:p.steady,percussive:p.attack,residual:p.residue,tonal:p.tone}
  const expressive={...f,register:extend(lead.pitch,n,true),
    voicing:extend(lead.presence,n),contour:extend(lead.direction,n)}
  return {sound,expressive}
}
export type Layers=ReturnType<typeof layers>['sound']

export function layers(...params:Parameters<typeof layerSteps>){return run(layerSteps(...params))}
