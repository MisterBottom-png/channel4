/** Measure a proposed clock in isolation. Keep all other unmodified
 * choices and recompute the release measure and confidence solvers on
 * each challenge. A research replay, never a waveform-to-ride score. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {deserialize} from 'node:v8'
import {unseal,sha,seal} from './inputs.mjs'
import {context} from '../../../src/music/context.ts'
import {choosePulse} from '../../../src/music/tracker.ts'
import {measures} from '../../../src/music/measure.ts'
import {timingFor,lockAt} from '../../../src/music/timing.ts'
import {braid} from '../../../src/music/braid.ts'
import {challenger} from '../../../src/music/consensus.ts'
import {levelChanges} from '../../../src/music/level.ts'
const [src,cache,out,policies='raw,beam,conservative']=process.argv.slice(2)
const dec=unseal(src)
const runs=Object.fromEntries(policies.split(',').map(x=>[x,{...dec,rows:{...dec.rows},pipeline:{...dec.pipeline,'braid.ts':sha(file('src/music/braid.ts')),'consensus.ts':sha(file('src/music/consensus.ts'))},variant:x}]))
const name=m=>m?m.numerator+'/'+m.denominator:null
for(const [id,r] of Object.entries(dec.rows)){
  const source=file(join(cache,id+'.bin'))
  if(sha(source)!==r.sha256)throw Error('cache mismatch')
  const {p,f,e}=deserialize(source)
  const c=choosePulse(f,p,e)
  let cx
  const tested=new Map(),tests=[]
  for(const [key,run] of Object.entries(runs)){
    const prediction=key==='paired'||key==='direct'?braid(f,p,c,e,key):challenger(f,p,c,e,key)
    if(!prediction)continue
    const {p:q,proposal}=prediction
    const digest=sha(q.beats)
    if(tested.has(digest)){run.rows[id]=tested.get(digest);tests.push(key+'=');continue}
    const t=performance.now()
    const m=measures(f,q,cx??=context(f),e)
    const timing=timingFor(f,q,e),times=q.tempo.map(r=>r.time)
    const bins=times.map((t,i)=>[+lockAt(timing,t).toFixed(4),+q.tempo[i].confidence.toFixed(4)])
    const row=run.rows[id]={...r,bpm:q.bpm,beats:times,bins,confidence:q.pulseConfidence,path:'challenge',proposal,
      downbeats:[...m.downbeats],meter:name(m.meter),bars:m.bars.map(b=>[b.start,b.end,name(b.meter)]),timing:timing.timing,
      ms:performance.now()-t}
    tested.set(digest,row)
    tests.push(key+' '+q.bpm+' '+levelChanges(times).length)
  }
  if(tests.length)console.log(id,r.bpm,r.path,tests.join(' '))
}
for(const [key,run] of Object.entries(runs))seal(out+'-'+key+'.json',run)
