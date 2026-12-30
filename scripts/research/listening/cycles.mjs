/** Blinded isolated comparison of an anchor-first subdivision and a
 * multi-cycle salience estimate. Score with dec-score after sealing. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {deserialize} from 'node:v8'
import {unseal,sha,seal} from './inputs.mjs'
import {context} from '../../../src/music/context.ts'
import {choosePulse} from '../../../src/music/tracker.ts'
import {measures} from '../../../src/music/measure.ts'
import {timingFor,lockAt} from '../../../src/music/timing.ts'
import {accentHierarchy,regularBars} from './accent-trial.ts'
import {barClock} from '../../../src/music/hierarchy.ts'
const [src,cache,out]=process.argv.slice(2)
const dec=unseal(src)
const runs=Object.fromEntries(['anchors','nested','phase'].map(x=>[x,{...dec,rows:{...dec.rows},pipeline:{...dec.pipeline,'hierarchy.ts':sha(file('src/music/hierarchy.ts'))},variant:x}]))
const name=m=>m?m.numerator+'/'+m.denominator:null
for(const [id,r] of Object.entries(dec.rows)){
  if(r.group==='sonata'||r.group==='quartet')continue
  const source=file(join(cache,id+'.bin'))
  if(sha(source)!==r.sha256)throw Error('cache mismatch')
  const {p,f,e}=deserialize(source)
  const c=choosePulse(f,p,e),q=c.pulse
  const paired=c.decisions.some(d=>d.reason==='faster notes'||d.reason==='acoustic pairs')
  const m=measures(f,q,context(f),c.meterEvidence,paired?p:undefined)
  function apply(key,pulse,meter,details){
    const timing=timingFor(f,pulse,e),times=pulse.tempo.map(r=>r.time)
    const bins=times.map((t,i)=>[+lockAt(timing,t).toFixed(4),+pulse.tempo[i].confidence.toFixed(4)])
    const row=runs[key].rows[id]={...r,bpm:pulse.bpm,beats:times,bins,confidence:pulse.pulseConfidence,path:key,details,
      downbeats:[...meter.downbeats],meter:name(meter.meter),bars:meter.bars.map(b=>[b.start,b.end,name(b.meter)]),timing:timing.timing}
    console.log(id,key,r.bpm,row.bpm,r.meter,row.meter,row.downbeats.length)
  }
  const b=barClock(f,c,e)
  if(b)apply('anchors',b.p,b.m,b.trials)
  const a=accentHierarchy(f,q,m,e)
  if(!a?.length)continue
  const x=a[0],n=m.meter.pulses,old=a.find(z=>z.n===n)
  for(const key of ['nested','phase'])runs[key].rows[id]={...r,fits:a}
  if(old&&x.n>n&&m.meter.numerator===n&&x.n<=6&&x.extra>.08&&x.margin>.07&&Math.min(...x.fused)>.21&&x.weights.filter(w=>w>.1).length>2)
    apply('nested',q,regularBars(f,q,m,x.n,x.k,x.support),a)
  if(old&&old.margin>.14&&Math.min(...old.fused)>.18&&old.weights.filter(w=>w>.10).length>1&&m.bars.length<q.tempo.length/n*.92)
    apply('phase',q,regularBars(f,q,m,n,old.k,old.support),a)
}
for(const [key,run] of Object.entries(runs))seal(out+'-'+key+'.json',run)
