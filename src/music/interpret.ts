/** Shared interpretation after the final pulse/bar grid. Sparse new
 * evidence can always abstain. A full harmonic turn is allowed to be a
 * phrase even if it is too weak or too diffuse to be an action. */
import { SPECTRA_PER_SECOND } from '../spectrum.ts'
import type { Context } from './context.ts'
import type { Measures } from './measure.ts'
import type { Timing } from './timing.ts'
import type { Rest } from './entrances.ts'
import type { Features } from './features.ts'
import type { Layers } from './layers.ts'
import type { Pulse } from './pulse.ts'
import { stage } from './pass.ts'
import { chapterSteps } from './chapters.ts'
import { gainSteps, repriseSteps } from './reprise-profile.ts'
import { conduct } from './performance.ts'
import { rotations } from './cycles.ts'
import { changeSteps } from './changes.ts'
import { recurrenceSteps } from './recurrence.ts'
import { localFormSteps } from './form-local.ts'
import { eventSteps } from './events.ts'
import { narrativeSteps } from './narrative.ts'
import { structure } from './structure.ts'
import type { ContextPrediction } from './form-context.ts'

export function* interpretSteps(f:Features,c:Context,p:Pulse,m:Measures,timing:Timing,rests:Rest[],
  layers:Layers,enhanced:boolean,override?:ContextPrediction){
  const changes=yield* stage(changeSteps(f,p,m,timing,layers,rests),0,.08)
  const reprise=yield* stage(repriseSteps(f),.08,.14)
  gainSteps(changes.gain,reprise)
  const recurrence=yield* stage(recurrenceSteps(f.chroma,SPECTRA_PER_SECOND),.14,.26)
  // Existing proposals remain an explicit ablation. If the optional
  // contextual head is missing, use acoustic evidence without roles.
  const proposal=override??(enhanced?yield* stage(localFormSteps(f.chroma,SPECTRA_PER_SECOND),.26,.68):undefined)
  const cycles=rotations(f,m,layers,timing,changes,proposal)
  const s=structure(f,c,p,m,!!proposal,timing,{changes,rests,recurrence,proposal,cycles})
  yield .72
  const narrative=yield* stage(narrativeSteps(f,changes,layers,s.sections,s.phrases,proposal),.72,.87)
  narrative.cycles=cycles
  if(layers.parts)narrative.performance=yield* stage(conduct(layers.parts,layers,s.phrases,f.energy,f.duration),.87,.91)
  if(layers.parts)narrative.chapters=yield* stage(chapterSteps(f,layers,{...narrative,reprise},s.sections),.91,.96)
  const events=yield* stage(eventSteps(f,p,timing,rests,layers,s,narrative),.96,1)
  return {s,story:{...narrative,events}}
}
