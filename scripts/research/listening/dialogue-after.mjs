/** Blinded, paired end-to-end rerun on independent generated mixtures.
 * Reuse the earlier beat model's exact output. Recreate every signal and
 * the entire game path from downmix to movement, and check for clock drift.
 * All measurements use the game code, with ablations at a single interface. */
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from './inputs.mjs'
import {roster,generate} from './dialogue.mjs'
import {vector} from './edges-input.mjs'
import {positionedInput} from '../../../src/music/spatial.ts'
import {run} from '../../../src/music/pass.ts'
import {analyze} from '../../../src/analysis.ts'
import {preflight} from '../../../src/prepare.ts'
import {signals,chapters} from '../../../src/music/chapters.ts'
import {reprises} from '../../../src/music/reprise-profile.ts'
const [src,dest]=process.argv.slice(2)
const frozen=unseal(src)
const {rows,fold,n}=frozen
assert.equal(fold,'reserve')
assert.equal(frozen.generator,sha(file('scripts/research/listening/dialogue.mjs')))
const path=['analysis','prepare','spectrum','math','physics','terrain','course','arrange','scoring','decisions','release','swell','flow','dynamics'].map(k=>'src/'+k+'.ts')
path.push(...ls('src/music').filter(s=>s.endsWith('.ts')).map(s=>'src/music/'+s),
  ...ls('engine').filter(s=>/\.(json|wasm|bin)$/.test(s)).map(s=>'engine/'+s))
const inventory=()=>Object.fromEntries(path.map(s=>[s,sha(file(s))]))
const code=inventory()
for(const x of ['src/music/beat-model.ts','src/music/spatial.ts'])assert.equal(code[x],frozen.code[x])
const forecasts=[]
for(const [i,{kind,seed}] of roster(fold,n).entries()){
 const old=rows[i]
 const {x}=generate(seed,kind)
 assert.equal(sha(x),old.input)
 const {pcm,guide,air}=run(positionedInput(x,undefined,true))
 assert.equal(sha(pcm),old.pcm)
 assert.equal(sha(guide),old.guide)
 const e={beat:vector(old.beat),bar:vector(old.bar)}
 const start=performance.now()
 const a=analyze(pcm,12000,e,air),now=performance.now()
 assert.equal(a.duration,old.seconds)
 assert.equal(sha(a.beats),old.beats)
 assert.equal(sha(a.downbeats),old.bars)
 const story=a.listening.story
 const {starts,candidates,blocks}=story.chapters
 const checked=preflight(a)
 const cost=performance.now()-now
 const view={...story,reprise:reprises(a)}
 const score=key=>chapters(a,a.listening.layers,view,a.sections,key).starts.slice(1)
 const sets={before:old.sections,oldChroma:old.chroma,passages:a.sections.slice(1).map(s=>s.start),
   chroma:story.proposals.map(p=>p.time),blocks,chapters:starts.slice(1)}
 assert.deepEqual(score(),sets.chapters)
 for(const key of [...signals,'labels','blocks','cycles','grid','reprise','pattern','level','edges','rest'])
    sets['no-'+key]=score(key)
 const {plan}=checked
 const lifts=checked.sections.filter(s=>s.launch).map(s=>s.start)
 forecasts.push({id:old.id,input:old.input,sets,seconds:a.duration,ms:now-start,cost,candidates,lifts,beforeLifts:old.lifts,
   motion:{checked:plan.checked,attempts:plan.audit.attempts,fallback:plan.audit.fallback,suppressed:plan.audit.suppressed,
     smoothing:plan.smoothing,releases:plan.reference.releases.length}})
 console.log(i+1,Math.round(now-start),Math.round(cost))
}
assert.equal(rows.length,forecasts.length)
assert.deepEqual(inventory(),code)
seal(dest,{fold,n,forecasts,input:sha(file(src)),script:sha(file(new URL(import.meta.url))),code})
