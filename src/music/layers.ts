import { run, stage } from './pass.ts'
import type { Air } from './tiles.ts'
import type { Features } from './features.ts'
import type { Peaks } from './peaks.ts'
import { activity, lineLevel } from './activity.ts'
import { extend, voiceSteps } from './voices.ts'
import { harmony } from './harmony.ts'
import { footprintSteps, transientModel } from './hits.ts'
import { normalize } from './curves.ts'

/** One shared spectral observation pass. Retain the old predominant-line
 * descriptors for the existing beat, meter and trained boundary inputs.
 * Use the multiple-path estimate for motion and the expressive gestures. */
export function* layerSteps(f:Features,p:Peaks,pcm:Float32Array,rate:number,air?:Air){
  const n=f.energy.length
  const lines=yield* stage(voiceSteps(p),0,.23)
  const {lead,bass,rival}=lines
  const bassLevel=lineLevel(p,bass),leadLevel=lineLevel(p,lead)
  const leadActivity=activity(lead,leadLevel,f.duration)
  const bassActivity=activity(bass,bassLevel,f.duration)
  yield .26
  const chords=harmony(p,lines)
  yield .31
  const transients=yield* stage(footprintSteps(pcm,rate,air),.31,.98)
  const highBand=air?normalize(Float32Array.from({length:n},(_,i)=>
    Math.max(air.edge[i*2]??0,air.edge[i*2+1]??0)),.994):null
  const width=air?Float32Array.from({length:p.tone.length},(_,i)=>air.width[i*8]??0):null
  const detail=air&&transientModel()?'shared':'acoustic'
  const sound={hz:25 as const,origin:0,lead,bass,rival,bassLevel,leadLevel,bassActivity,leadActivity,
    highBand,highHz:100 as const,width,detail,transients,chords,
    steady:p.steady,percussive:p.attack,residual:p.residue,tonal:p.tone}
  const expressive={...f,register:extend(lead.pitch,n,true),
    voicing:extend(lead.presence,n),contour:extend(lead.direction,n)}
  return {sound,expressive}
}
export type Layers=ReturnType<typeof layers>['sound']

export function layers(...params:Parameters<typeof layerSteps>){return run(layerSteps(...params))}
