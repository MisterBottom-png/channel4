/** Adversarial safety audit. Synthetic control curves intentionally jump
 * more quickly than any recording in the corpus. No musical scoring here. */
import { writeFileSync } from 'node:fs'
import { steady } from '../tests/helpers.ts'
import { timingSpans } from '../src/music/timing.ts'
import { smooth, randomStream } from '../src/math.ts'
import { preflight } from '../src/prepare.ts'
import { alignment,DIRECT } from '../src/audit.ts'
const seed=371536
const mixedTiming=process.argv.includes('--timing')
const rand=randomStream(seed)
const total=Number(process.argv[2]||1500)
const results={seed,total,attempts:[0,0,0,0,0],failed:[],fallback:0,suppressed:0,regularGrid:0,
  maxSlope:0,maxDrift:0,maxHeight:0,maxError:0,crossings:0,landings:0,
  guards:{},guardedCharts:0,distinctAdjustedWaves:0,waves:0,smoothing:[0,0,0],links:{},retries:[]}
for(let k=0;k<total;k++){
  const bpm=mixedTiming?28+rand()*196:50+rand()*172
  const d=1+rand()**1.5*116
  const c=steady(bpm,d,Math.floor(2+rand()*10))
  c.seed=k*479
  for(const a of [c.energy,c.bass,c.sparkle,c.tension,c.anticipation,c.release,c.contour]){
    const split=Math.round(12+rand()**2*479)
    for(let i=0;i<a.length;i+=split)a.fill(rand()>.5?0:1,i,i+split)
  }
  for(let t=3.78+rand()*2;t<d-3.2;t+=9.6+rand()*17){
    c.sections.at(-1).end=t
    c.sections.push({...c.sections[0],start:t,end:d,launch:true})
  }
  for(let t=1.36+rand();t<d;t+=.2+rand()**2*5.13){
    c.cues.push({time:t,prepare:Math.max(0,t-1.6),strength:rand(),kind:rand()<.5?'arrival':'release'})
  }
  if(mixedTiming){
    // Exercise the playback side independently from the detectors. Insert
    // transitions at arbitrary locations, including either side of lifts.
    const extra=randomStream(77191+k)
    const freeOnly=k%5===0,offset=extra()*12,period=4+extra()*11
    c.beatWeight=c.beatWeight.map((v,i)=>freeOnly?0:v*smooth(-.32,.32,Math.sin((i/100+offset)*Math.PI/period)))
    c.timing=timingSpans(c.beatWeight,c.duration)
    c.expression=c.energy.slice()
    for(let t=extra();t<c.duration;t+=.32+extra()**2*1.68)c.attacks.push({time:t,strength:extra()})
  }
  try{
    const verified=preflight(c)
    const {audit,smoothing,guards,regularGrid,checked,peaks}=verified.plan
    const links=alignment(verified)
    if(links.some(x=>x.type==='lift'&&!x.removed&&Math.abs(x.delta)>.001))throw Error('Missing scheduled lift')
    if(checked.misses)throw Error('Reference rider missed a landing')
    const scheduled=peaks.filter(x=>x.start>0&&x.start<verified.duration)
    if(checked.crossings!==scheduled.length)throw Error('Reference rider missed a scheduled crest')
    results.attempts[audit.attempts-1]++
    results.smoothing[smoothing]++
    if(audit.fallback)results.fallback++
    if(regularGrid)results.regularGrid++
    results.suppressed+=audit.suppressed.length
    if(guards.length)results.guardedCharts++
    results.distinctAdjustedWaves+=new Set(guards.map(x=>x.time)).size
    for(const g of guards)results.guards[g.parameter]=(results.guards[g.parameter]??0)+1
    for(const key of ['maxSlope','maxDrift','maxHeight','maxError'])results[key]=Math.max(results[key],checked[key])
    for(const key of ['crossings','landings'])results[key]+=checked[key]
    results.waves+=peaks.filter(x=>x.start>=0&&x.start<d).length
    const lost=[]
    for(const a of links){
      const stat=results.links[a.type]??={total:0,aligned:0,shifted:0,unpaired:0,sacrificed:0}
      stat.total++
      stat[a.status]++
      if(a.removed||Math.abs(a.initial)<=DIRECT&&a.status!=='aligned'){
        lost.push(a)
        stat.sacrificed++
      }
    }
    if(audit.attempts>1)results.retries.push({k,bpm,d,failures:audit.failures,smoothing,
      regularGrid,suppressed:audit.suppressed,lost})
  }catch(e){
    results.failed.push({k,d,bpm,message:String(e)})
  }
  if(k%500===499)console.log(k+1,results.attempts,results.failed.length)
}
const {retries,...counts}=results
console.log(counts)
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(results,null,2)+'\n')
if(results.failed.length)process.exitCode=1
