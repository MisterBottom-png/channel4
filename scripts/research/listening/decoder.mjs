/** Blinded, fast *decoder* comparison. Uses the locally prepared 3.3
 * acoustic inputs and model activations. Re-run the waveform benchmarks
 * before promoting any change. Never point this at arbitrary input data. */
import {readFileSync as file,existsSync,readdirSync as ls} from 'node:fs'
import {join} from 'node:path'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {moduleAt,seal,sha,project} from './inputs.mjs'
const [root,cache,assets,out,selection='all',variant='hybrid']=process.argv.slice(2)
const {choosePulse,decodeEvidence}=await moduleAt(root,'src/music/tracker.ts')
const {context}=await moduleAt(root,'src/music/context.ts')
const {timingFor,lockAt}=await moduleAt(root,'src/music/timing.ts')
const {measures}=await moduleAt(root,'src/music/measure.ts')
const grid=existsSync(join(root,'src/music/entrances.ts'))?await moduleAt(root,'src/music/entrances.ts'):null
const cohort=d=>ls(join(assets,d,'waves')).sort().filter(f=>f.endsWith('.wav')).map(f=>f.slice(0,-4))
const sets={project:project(root).map(t=>t.id),jazz:['livery_stable_blues','st_louis_blues'],piano:cohort('net'),quartet:cohort('quartet'),sonata:cohort('schubert')}
const rows={}
const clock=p=>p.tempo.map(r=>r.time)
const signature=m=>m?m.numerator+'/'+m.denominator:null
const pipeline=Object.fromEntries(ls(join(root,'src/music')).sort().map(f=>[f,sha(file(join(root,'src/music',f)))]))
for(const [group,ids] of Object.entries(sets)){
 if(selection!=='all'&&!selection.split(',').includes(group))continue
 for(const id of ids){
  const k=file(join(cache,id+'.bin'))
  const {name,f,p:raw,e}=deserialize(k)
  assert.equal(id,name)
  assert.equal(e.beat.length,e.bar.length)
  const guide=decodeEvidence(e)
  const evidence=variant==='quick'?undefined:e
  const t=performance.now()
  const choice=choosePulse(f,raw,evidence)
  const c=context(f)
  const legacy=()=>{
    const p=choice.pulse,paired=choice.decisions.some(d=>d.reason==='faster notes'||d.reason==='acoustic pairs')
    return {p,m:measures(f,p,c,choice.meterEvidence,paired?raw:undefined),timing:timingFor(f,p,evidence),rests:[],decisions:choice.decisions}
  }
  const {p,m,timing,rests,decisions}=grid&&variant!=='global'?grid.performanceGrid(f,c,raw,choice,evidence):legacy()
  const ms=performance.now()-t
  const times=clock(p)
  assert.ok(times.every((v,i)=>Number.isFinite(v)&&(!i||v>times[i-1])))
  const tag=extra=>({duration:f.duration,ms,group,sha256:sha(k),...extra})
  const bins=times.map((t,i)=>[+lockAt(timing,t).toFixed(4),+p.tempo[i].confidence.toFixed(4)])
  rows[id]=tag({raw:clock(raw),neural:Array.from(guide.times),neuralBars:Array.from(guide.downbeats),quality:guide.quality,agreement:choice.agreement,
    rawBpm:raw.bpm,guideBpm:guide.interval?60/guide.interval:null,bpm:p.bpm,confidence:p.pulseConfidence,path:choice.path,beats:times,bins,
    downbeats:[...m.downbeats],meter:signature(m.meter),bars:m.bars.map(b=>[b.start,b.end,signature(b.meter)]),timing:timing.timing,rests,decisions})
  console.log(id,p.bpm,guide.quality.toFixed(2),choice.path,rests.length,m.bars.length,Math.round(ms))
 }
}
seal(out,{schema:1,type:'decoder',variant,pipeline,rows})
