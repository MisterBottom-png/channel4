/** Freeze the result of the same interpretation path used by the worker.
 * Developer scratch only. No raw PCM, identity metadata or references. */
import {writeFileSync as save,readFileSync as file,mkdirSync} from 'node:fs'
import {serialize} from 'node:v8'
import {join} from 'node:path'
import {observations} from './ride-input.mjs'
import {project,sha,seal} from './inputs.mjs'
import {scenerySeed} from '../../../src/music/identity.ts'
import {interpretSteps} from '../../../src/music/interpret.ts'
import {localFormSteps} from '../../../src/music/form-local.ts'
import {run} from '../../../src/music/pass.ts'
import {structure} from '../../../src/music/structure.ts'
import {mean} from '../../../src/music/curves.ts'
import {worldFor} from '../../../src/visual/world.ts'

const [root,dest,variant,...filter]=process.argv.slice(2)
mkdirSync(dest,{mode:0o700})
const library=project('.')
const rows=[]
for(const a of observations(root,filter)){
 const {f,expressive:x,c,p,m,timing,listening:l,tracking,id,set}=a
 const started=performance.now()
 const proposal=variant==='harmony'?run(localFormSteps(l.layers.chords.profile,5)):undefined
 const read=variant==='oldForm'?{s:structure(x,c,p,m,true,timing)}:run(interpretSteps(x,c,p,m,timing,l.rests,l.layers,variant!=='direct',proposal))
 const ms=performance.now()-started
 const {s,story}=read
 const {loudness, ...observable}=x
 const source=library.find(r=>r.id===id)
 const chart={...observable,...s,...p,...m,...timing,tracking,listening:{...l,story,signatureVoice:mean(f.voicing)},
  scenerySeed:source?scenerySeed(file(source.file)):undefined}
 const blob=serialize(chart)
 const info={id,set,sha:sha(blob),input:a.digest,ms,coast:worldFor(chart).coast,legacyVoice:worldFor({...chart,voicing:f.voicing}).coast,
  seconds:chart.duration,proposals:story?.proposals.map(p=>p.time)}
 rows.push(info)
 save(join(dest,id+'.obs'),blob,{flag:'wx',mode:0o600})
 console.log(id,info.coast,info.legacyVoice,Math.round(ms),s.sections.length,s.sections.filter(x=>x.launch).length,s.phrases.length,
   story?.links.filter(q=>q.support>=.58).length,story?.events?.length,story?.sections.map(x=>x.role==='unknown'?'-':x.role).join(' '))
}
const files=['association','changes','form','form-local','form-model','form-input','form-context','infill','interpret','narrative','motif','recurrence','structure','events']
const code=Object.fromEntries([...files.map(k=>'src/music/'+k+'.ts'),'engine/structure.json','engine/family.json','src/analysis.ts','scripts/research/listening/story-cache.mjs'].map(k=>[k,sha(file(k))]))
seal(join(dest,'index.json'),{variant,rows,code})
