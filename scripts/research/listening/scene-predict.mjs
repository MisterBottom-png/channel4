import {scene,sceneCases} from './scenes.mjs'
import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {collectInput} from '../../../src/music/tiles.ts'
import {prepare} from '../../../src/prepare.ts'
import {local,changes} from '../../../src/music/changes.ts'
const [split,n,out]=process.argv.slice(2)
const result=[]
for(const [seed,k] of sceneCases(split,+n)){
 const {x}=scene(seed,k)
 const {pcm,air}=collectInput(x)
 const a=prepare(pcm,12000,undefined,air)
 const {listening:l,plan}=a
 const d=l.story?.changes??changes({...a,loudness:l.observations.loudness.values},a,a,a,l.layers,l.rests)
 const fields=['arrival','release','gain','interruption','texture','rhythm','expectation','ramp','line','current','activity','quiet','recovery','pitch']
 const traces=Object.fromEntries(fields.map(k=>[k,Array.from(d[k],v=>Math.round(v*10000)/10000)]))
 result.push({seed,k,source:sha(x),hz:d.hz,traces,accepted:plan.checked,smoothed:plan.smoothing,fallback:plan.audit.fallback,suppressed:plan.audit.suppressed,attempts:plan.audit.attempts,
  rests:l.rests,anchors:plan.peaks.filter(p=>p.start>0&&p.start<a.duration).map(p=>({start:p.start,source:p.source})),
  stories:l.story?.sections,links:l.story?.links,events:l.story?.events?.filter(e=>['arrival','break','return','drop'].includes(e.type)),
  sections:a.sections.map(s=>({start:s.start,end:s.end,lift:s.launch,level:local(d.arrival,s.start)}))})
 console.log(seed,k,a.sections.length,'peaks',plan.peaks.length,'tiers',plan.smoothing,'launch',a.sections.filter(s=>s.launch).map(s=>s.start.toFixed(2)))
}
seal(out,{split,result,code:Object.fromEntries(['src/music/changes.ts','scripts/research/listening/scenes.mjs','scripts/research/listening/scene-predict.mjs'].map(k=>[k,sha(file(k))]))})
