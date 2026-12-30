/** Blinded recording adapter. Keep seconds on the decoded clock. Return
 * only the evaluation outputs. Never return the input, names or features.
 * This module is built privately against either production checkout. */
import {makeTrack,openFile} from '@subject/sound.ts'
const times=(rows:any[])=>rows.map(x=>x.time)
const grades=(a:Uint8Array)=>Array.from(a)
const hz=(n:number)=>n>0?440*2**((n-69)/12):0
async function predict(quick=false){
 const selected=document.querySelector('input')!.files![0]
 const controller=new AbortController()
 const clip=await openFile(selected,controller.signal)
 const begin=performance.now()
 const {chart:c}=await makeTrack(clip,controller.signal,undefined,quick?AbortSignal.abort():undefined)
 const ms=performance.now()-begin
 const l=c.listening,story=l?.story,v=l?.layers,s=v?.parts
 const drums={kick:'impact',snare:'strike',cymbals:'tick'}
 const lead=v?.lead
 const attacks=v&&Object.fromEntries(Object.entries(drums).map(([k,kind])=>[k,v.transients.filter((a:any)=>a.kind===kind).map((a:any)=>a.peak)]))
 const tones=lead&&Array.from(lead.pitch,(n:number,i)=>lead.presence[i]>.14?hz(n):0)
 const r=c.plan.reference
 return JSON.stringify({duration:c.duration,samples:clip.audio.length,ms,hybrid:!!c.tracking.neural,
   grid:times(c.tempo),heard:l?Array.from(l.pulse.asserted):
     times(c.tempo.filter(t=>t.confidence&&t.time>=0&&t.time<c.duration&&!(c.beatWeight[Math.round(100*t.time)]<=.14))),bars:Array.from(c.downbeats),
   meters:c.bars.map(({start,end,meter}:any)=>[start,end,meter.numerator,meter.denominator]),
   phrases:c.phrases.map((p:any)=>p.start),sections:c.sections.map((s:any)=>s.start),
   chapters:story?.chapters?.starts,proposals:story&&times(story.proposals),
   roles:story?.sections.map(({start,end,family,role}:any)=>({start,end,family,role})),
   spans:l?.pulse.spans.map(({start,end,mode}:any)=>({start,end,mode})),
   attacks,tones,chords:v&&Array.from(v.chords.chord.code),activity:s&&Object.fromEntries(s.lanes.map((u:any)=>
     [u.instrument,{score:grades(u.confidence),threshold:u.threshold}])),
   safety:{checked:!!c.plan.checked,misses:c.plan.checked?.misses,fallback:!!c.plan.audit?.fallback},
   releases:r.releases?.map((q:any)=>q.input),holds:r.holds.map((q:any)=>q.end),crests:times(r.passes)})
}
Object.assign(window,{predict})
