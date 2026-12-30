/** Blinded planning pass. Use only a scratch snapshot of the worker's
 * input to preflight. This is a crossover diagnostic, not model latency.
 * Report release results only from the complete end-to-end harness. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {deserialize} from 'node:v8'
import {preflight} from '../../../src/prepare.ts'
import {unseal,seal,sha} from './inputs.mjs'
const [root,dest,mode='complete',...filter]=process.argv.slice(2)
const {rows,variant,code}=unseal(join(root,'index.json'))
const predictions=[]
for(const data of rows){
 if(filter.length&&!filter.includes(data.set)&&!filter.includes(data.id))continue
 const {id,set,sha:digest}=data
 const raw=file(join(root,id+'.obs'))
 assert.equal(sha(raw),digest)
 const chart=deserialize(raw)
 const story=chart.listening.story
 const start=performance.now()
 if(mode==='without-orchestration'){
   delete story.performance
   story.events=story.events.filter(e=>e.source!=='parts'&&e.source!=='handovers')
   story.events.forEach((v,i)=>{v.id=i})
 }
 if(mode==='without')delete chart.listening.story
 if(mode==='without-events')chart.listening.story={...story,events:[]}
 if(mode==='without-links')chart.listening.story={...story,links:[],events:story.events.filter(e=>e.type!=='return')}
 const base={id,set,digest,duration:chart.duration}
 try{
   const result=preflight(chart)
   const {plan,sections,phrases,cues}=result
   const peaks=plan.peaks.filter(w=>w.start>=0&&w.start<chart.duration)
   const {passes,holds,contacts}=plan.reference
   const record={...base,ms:performance.now()-start,bpm:chart.bpm,group:chart.meter,
     sections:sections.map(s=>s.start),phrases:phrases.map(s=>s.start),
     launches:sections.filter(s=>s.launch).map(s=>s.start),cues,harmonic:phrases.filter(s=>s.harmonicConfidence).map(s=>s.start),
     proposals:data.proposals,coast:data.coast,legacyVoice:data.legacyVoice,
     performance:story?.performance?{phrases:story.performance.phrases,handoffs:story.performance.handovers}:null,
          events:story?.events,links:story?.links,roles:story?.sections,
     peaks,crests:peaks.map(a=>a.start),passes:[0,...passes.map(a=>a.time)],holds,contacts,releases:plan.reference.releases,decisions:plan.decisions,
     checked:plan.checked,guards:plan.guards.length,attempts:plan.audit.attempts,fallback:plan.audit.fallback,suppressed:plan.audit.suppressed,
     smoothing:plan.smoothing,valleys:plan.valleys}
   predictions.push(record)
   console.log(id,peaks.length,record.launches.length,record.checked.landings,record.checked.misses,record.smoothing,record.fallback,Math.round(record.ms))
 }catch(err){
   predictions.push({...base,failed:err.message})
   console.log('FAILED',id,err.message)
 }
}
for(const k of ['terrain','analysis','prepare','flow','physics','scoring','swell','course','audit','arrange','decisions','release'])code[k]=sha(file('src/'+k+'.ts'))
seal(dest,{mode,variant,code,script:sha(file('scripts/research/listening/plan-predict.mjs')),predictions})
