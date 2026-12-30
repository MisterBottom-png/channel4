import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {reprises} from '../../../src/music/reprise-profile.ts'
import {signals,chapters} from '../../../src/music/chapters.ts'
const [root,dest,mode='diagnostic']=process.argv.slice(2)
const {rows,fold,n}=unseal(join(root,'index.json'))
const forecasts=[]
for(const row of rows){
 const raw=file(join(root,row.id+'.obs'))
 assert.equal(sha(raw),row.digest??row.sha)
 const a=deserialize(raw),l=a.listening,story=l.story
 const start=performance.now()
 story.reprise??=reprises(a)
 const {candidates,starts,blocks}=chapters(a,l.layers,story,a.sections)
 const ms=performance.now()-start
 const sets={before:a.sections.slice(1).map(s=>s.start),chroma:story.proposals.map(p=>p.time),
    blocks,chapters:starts.slice(1)}
 if(mode==='components'){
  for(const key of [...signals,'labels','blocks','cycles','grid','reprise','pattern','level','edges','rest'])
    sets['no-'+key]=chapters(a,l.layers,story,a.sections,key).starts.slice(1)
 }
 forecasts.push({id:row.id,input:row.input,sets,seconds:a.duration,ms,candidates,lifts:a.sections.filter(s=>s.launch).map(s=>s.start)})
 console.log(row.id,Math.round(a.duration),sets.before.length,sets.chroma.length,blocks.length,sets.chapters.length,
  candidates.filter(q=>q.reason==='repeat').length,Math.round(ms))
}
const scripts=['src/music/reprise-profile.ts','src/music/pattern-change.ts','src/music/chapters.ts','src/music/blocks.ts','scripts/research/listening/chapters-predict.mjs']
seal(dest,{fold,n,forecasts,input:sha(file(join(root,'index.json'))),code:Object.fromEntries(scripts.map(s=>[s,sha(file(s))]))})
