import type { Performance } from './performance.ts'
import type { Cycle } from './cycles.ts'
import type { Chapters } from './chapters.ts'
import { clamp, smooth } from '../math.ts'
import { SPECTRA_PER_SECOND } from '../spectrum.ts'
import { peak, average } from './curves.ts'
import { type ContextPrediction, segmentEvidence, type FunctionTag } from './form-context.ts'
import { associationSteps, families, type Association } from './association.ts'
import { compactLinks, matchSteps, type Fragment, type ReturnLink } from './motif.ts'
import { localFamily } from './form-local.ts'
import type { Passage, Phrase } from './structure.ts'
import type { Features } from './features.ts'
import { local, portion, type Changes } from './changes.ts'
import type { Layers } from './layers.ts'
import { stage } from './pass.ts'

export type FunctionName=FunctionTag|'build'|'breakdown'|'drop'|'unknown'
export interface SectionContext {
  start:number;end:number;family:number;support:number
  role:FunctionName;alternative:FunctionName;roleEvidence:number;margin:number
  /** A strong link to an earlier passage. Separate from role and letter. */
  prior?:number
  basis:'neutral'|'order'|'return'|'layer contrast'|'trajectory'
}
export interface Narrative {
  chapters?:Chapters
  sections:SectionContext[]
  links:ReturnLink[]
  cycles:Cycle[]
  performance?:Performance
  families:Association[]
  changes:Changes
  model:'context'|'legacy'|'acoustic'
  association:boolean
  proposals:{time:number;support:number}[]
}

/** Interval retrieval never sees annotation times. Use complete sections,
 * phrases and a small set of elapsed and clock windows near their attacks.
 * Bounded windows also find a shorter phrase within an extended reprise. */
function fragments(f:Features,d:Changes,sections:Passage[],phrases:Phrase[],marks:number[]){
  const keep=new Set<string>(),parts:Fragment[]=[]
  function add(start:number,end:number,origin:Fragment['origin']){
    end=Math.min(end,f.duration)
    if(start<0||end-start<3.36)return
    const key=Math.round(start*5)+'/'+Math.round(end*5)
    if(keep.has(key))return
    keep.add(key)
    parts.push({start,end,origin})
  }
  function burst(t:number,origin:Fragment['origin']){
    add(t,t+7.6,origin)
    add(t,t+12,origin)
  }
  for(const a of sections)add(a.start,a.end,'section')
  for(const a of phrases)add(a.start,a.end,'phrase')
  let entry=0
  while(entry<f.loudness.length&&f.loudness[entry]<.03)entry++
  if(entry<f.loudness.length)burst(entry/100,'time')
  for(const s of marks)burst(s,'phrase')
  for(const s of sections)burst(s.start,'section')
  for(const a of phrases)burst(a.start,'phrase')
  let last=-9
  for(const pool of d.pools){
    const t=pool.start
    if(t-last<1.57||pool.clock==='pulse'&&t-last<2.74)continue
    if(pool.clock==='time'&&local(d.texture,t)<.22&&peak(f.onset,t,.12,.17)<.42)continue
    last=t
    const origin=pool.clock==='time'?'time':'clock'
    add(t,t+7.6,origin)
    if(pool.clock==='bar'){
      const width=pool.end-t
      const length=width*Math.max(2,Math.round(11/width))
      add(t,t+length,origin)
    }
  }
  return parts.sort((a,b)=>a.start-b.start||b.end-a.end)
}
function outline(f:Features,sections:Passage[],d:Changes,links:ReturnLink[],prediction:ContextPrediction|undefined,relations:Association[]){
  const {family,matches}=families(sections.length,relations,.30)
  const info:SectionContext[]=sections.map((s,i)=>{
    const {start,end}=s
    const earlier=links.find(l=>l.start>=start-.72&&l.start<Math.min(end,start+2.6)&&l.support>=.60&&l.prior<start-2)
    const later=links.find(l=>l.prior>=start-.72&&l.prior<Math.min(end,start+2.6)&&l.support>=.60&&l.start>=end-.65)
    const related=matches.find(x=>x.later===i)
    const support=related?.support??0
    const length=end-start
    const delta=segmentEvidence(prediction?.roles,start,end)
    const {name,strength,margin}=delta
    const section:SectionContext={start,end,family:family[i],support,role:'unknown',
      roleEvidence:strength,alternative:strength>0?name:'unknown',margin,basis:'neutral'}
    // A weak harmonic association can suggest a family, but restoring
    // a landmark needs an identifiable sequence or a strong family with
    // a comparable dynamic path. The trigger never depends on loudness.
    if(earlier)section.prior=earlier.prior
    else if(related&&support>.81&&related.change>.26&&related.similarity>.66){
      const other=sections[related.earlier]
      const a=portion(d.line,other.start,other.end),b=portion(d.line,start,end)
      if(Math.abs(a-b)<.32)section.prior=other.start
    }
    const lead=portion(d.line,start,end),heart=portion(d.density,start,end)
    const lift=local(d.arrival,start),rise=portion(d.ramp,start,end)
    const before=portion(d.drive,start-5,start),after=portion(d.drive,start,end)
    const past=Math.max(0,after-before)
    const texture=local(d.texture,start),low=portion(d.bassFlow,start,end)
    const line=average(f.voicing,start,end)
    const motion=portion(d.pitch,start,end)
    const responsive=heart>.06||lead>.125&&motion>.06
    function assign(role:FunctionName,evidence:number,basis:SectionContext['basis']){
      section.role=role
      section.roleEvidence=clamp(evidence)
      section.basis=basis
    }
    if(!responsive||length<3.3||average(f.energy,start,end)<.052)return section
    if(i>0&&lift>.67&&past>.22&&texture>.31&&low>.18&&heart>.12&&s.launch){
      assign('drop',.48*lift+.23*texture+.42*past,'layer contrast')
    }else if(i>0&&before-after>.23&&texture>.42&&heart<.19&&end<f.duration-6&&lead>.12){
      assign('breakdown',.39*texture+.85*(before-after),'layer contrast')
    }else if(rise>.34&&end<f.duration-4&&local(d.arrival,end)>.42&&portion(d.drive,end-2,end)-portion(d.drive,start,start+2)>.12){
      assign('build',.71*rise+.48*local(d.arrival,end),'trajectory')
    }else if(strength>=.38&&margin>.105&&length>4.1&&f.duration>=30){
      const repetition=!!earlier||!!later||matches.some(m=>(m.later===i||m.earlier===i)&&m.support>=.66&&m.change>=.14)
      if(name==='intro'&&i===0&&end<f.duration*.45&&sections.length>1)assign(name,strength,'order')
      else if(name==='outro'&&i===sections.length-1&&start>f.duration*.52&&strength>.54)assign(name,strength,'order')
      else if(name==='chorus'&&repetition&&strength>.43&&i>0&&
        (line>.23&&lead>.16||motion>.23&&heart>.15)&&texture>.19)assign(name,strength,'return')
      else if(name==='verse'&&i<sections.length-1&&strength>.5&&lead>.15&&(line>.22||repetition))assign(name,strength,'order')
      else if(name==='bridge'&&i>1&&i<sections.length-1&&!repetition&&texture>.36&&strength>.53)assign(name,strength,'layer contrast')
      else if(name==='pre-chorus'&&i<sections.length-1&&i>0&&rise>.12&&strength>.45&&
        segmentEvidence(prediction?.roles,end,sections[i+1].end).name==='chorus')assign(name,strength,'order')
      else if(name==='instrumental'&&strength>.65&&i>0&&motion>.17&&lead>.19&&texture>.34)assign(name,strength,'layer contrast')
    }
    return section
  })
  return {sections:info,families:matches}
}

export function* narrativeSteps(f:Features,d:Changes,l:Layers,sections:Passage[],phrases:Phrase[],prediction?:ContextPrediction,alternateProfile?:Float32Array){
  const hz=l.chords.hz
  const size=l.chords.profile.length/12
  const motion=Float32Array.from({length:size},(_,i)=>portion(l.lead.direction,(i-.4)/hz,(i+.6)/hz,l.hz))
  const strength=Float32Array.from({length:size},(_,i)=>{
    const t=i/hz
    const tone=portion(l.tonal,t-.08,t+.11,l.hz)
    return smooth(.018,.39,tone)*smooth(.005,.135,average(f.energy,t-.13,t+.13))
  })
  const borders=prediction?.borders??[]
  const snippets=fragments(f,d,sections,phrases,borders)
  // A repeated kick can have a very stable pitch but no sustained line.
  // Assess actual voiced activity first. Then subtract the six-second
  // background in each bin so a new continuous pedal does not hide a
  // quieter returning phrase.
  const profile=alternateProfile??l.chords.profile.slice()
  for(let i=0;i<size;i++){
    const t=i/hz
    const voice=portion(l.leadActivity.sustain,t-.1,t+.1,l.hz)
    const bass=portion(l.bassActivity.sustain,t-.1,t+.1,l.hz)
    strength[i]*=smooth(.025,.26,Math.max(voice,bass*.82))
    if(!alternateProfile){
      for(let j=12*i;j<12*i+12;j++){
        let base=0,n=0
        for(let k=j-15*12;k<=j+15*12;k+=12)if(k>=0&&k<profile.length){
          base+=l.chords.profile[k]
          n++
        }
        profile[j]=Math.max(0,profile[j]-.84*base/n)
      }
    }
  }
  const source={hz,profile,motion,strength,duration:f.duration}
  const candidates=yield* stage(matchSteps(source,snippets),0,.68)
  const links=compactLinks(candidates.filter(r=>r.support>=.35))
  const assoc=localFamily()
  const estimates=assoc?yield* stage(associationSteps({
    profile:f.chroma,hz:SPECTRA_PER_SECOND,duration:f.duration
  },sections.map(s=>({start:s.start,end:s.end,origin:'section'})),assoc),.68,.97):[]
  const summary=outline(f,sections,d,links,prediction,estimates)
  const proposals=prediction?borders.map(time=>({time,support:prediction.p[Math.round(time*4)]})):[]
  const narrative:Narrative={...summary,cycles:[],proposals,changes:d,links,association:!!assoc,model:!prediction?'acoustic':'recovered' in prediction&&prediction.recovered?'legacy':'context'}
  return narrative
}
