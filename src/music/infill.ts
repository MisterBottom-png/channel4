import { harmonicPolicy } from './model-policy.ts'
import { STRIDE } from './form-input.ts'
import { SPECTRA_PER_SECOND } from '../spectrum.ts'
import { clamp } from '../math.ts'
import { indexAt } from './curves.ts'
import type { Features } from './features.ts'
import type { Measures } from './measure.ts'
import type { Passage } from './structure.ts'
import type { ContextPrediction } from './form-context.ts'
import { boundaries } from './form-model.ts'
import detector from './boundary.json' with { type:'json' }

let valid:boolean|undefined

/** Give a recurring harmonic change inside a sustained passage a chance to
 * start a phrase. These candidates never trigger a launch. Audio energy,
 * frequency change and their timing decide those separately. Preserve the
 * 8-second separation used in the component evaluation after snapping. */
export function harmonicChanges(f:Features,m:Measures,sections:Passage[],proposal?:ContextPrediction){
  const separation=8
  if(!m.downbeats.length||!sections.some(s=>s.end-s.start>=2*separation))return []
  if(!proposal&&!(valid??=harmonicPolicy(detector)))return []
  const {p,borders}=proposal??boundaries(detector,f.chroma,SPECTRA_PER_SECOND)
  const taken=sections.map(s=>s.start).concat(f.duration)
  const marks:{time:number;probability:number}[]=[]
  const prob=(t:number)=>p[Math.round(t/STRIDE)]
  for(const t of borders.slice().sort((a,b)=>prob(b)-prob(a))){
    const i=indexAt(m.downbeats,t)
    const j=i+1<m.downbeats.length&&Math.abs(m.downbeats[i+1]-t)<Math.abs(t-m.downbeats[i])?i+1:i
    const bar=m.bars[j]
    if(!bar||bar.meter.confidence<.25)continue
    const at=m.downbeats[j]
    // Uncertain grid and harmony should not reinforce one another.
    const tolerance=clamp(.34*(bar.end-bar.start),.28,.72)
    if(Math.abs(at-t)>tolerance||taken.some(x=>Math.abs(x-at)<separation))continue
    taken.push(at)
    marks.push({time:at,probability:prob(t)})
  }
  return marks.sort((a,b)=>a.time-b.time)
}
