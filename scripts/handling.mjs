/** Measure a release at the valley separately from an air steering reversal.
 * Compare the same audio features on different engines via --engine. No
 * recording, waveform or individual chart is included in the report. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mono12k } from '../src/music/input.ts'
import { analyze } from '../src/analysis.ts'
import { mean,percentile } from '../src/music/curves.ts'
import { steady } from '../tests/helpers.ts'
import { digest } from './benchmark-bundle.mjs'
const args=process.argv.slice(2)
const opt=(k,f)=>args.includes(k)?args[args.indexOf(k)+1]:f
const engine=pathToFileURL(resolve(opt('--engine','.'),'src')+'/')
const {Ride,STEP}=await import(new URL('physics.ts',engine))
const {preflight}=await import(new URL('prepare.ts',engine))

function records(dir) {
  const library=JSON.parse(file('engine/library.json'))
  const data=file('engine/library.bin')
  if(library.hash!==digest(data))throw Error('Library hash mismatch')
  const cache=new Float32Array(data.buffer,data.byteOffset,data.length/4)
  const out={}
  for(const {name,index,length,sha256} of library.entries){
    if(sha256!==digest(file('assets/'+name)))throw Error('Soundtrack mismatch')
    const song=name.split('.')[0]
    const buf=file(join(dir,song+'.f32'))
    const a=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4)
    const left=new Float32Array(a.length/2),right=left.slice()
    for(let i=0;i<left.length;i++){left[i]=a[2*i];right[i]=a[2*i+1]}
    out[song]=analyze(mono12k(left,right),12000,{beat:cache.slice(index,index+length),bar:cache.slice(index+length,index+2*length)})
  }
  return out
}
const round=x=>Number(x.toFixed(5))
const stats=xs=>({n:xs.length,mean:round(mean(xs)),p05:round(percentile(xs,.05)),median:round(percentile(xs,.5)),p95:round(percentile(xs,.95))})
function steering(r) {
  return r.referenceDive?.()??(r.grounded?r.course.at(r.x).slope<0:r.vy<0)
}
// A comparison ride gets the same musical analysis and the same verified
// geometry. Delaying releases leaves dive starts and steering live.
function compare(c,late){
  const r=new Ride(c)
  let release=-1
  for(let i=1;i<=Math.floor(c.duration*60);i++) {
    let dive=late&&steering(r)
    if(late&&r.diving&&r.grounded&&!dive){
      if(release<0)release=r.time+.15
      dive=r.time<release-1e-6
    }
    if(!dive||!r.grounded)release=-1
    r.advance(i/60,dive)
    r.events.length=0
  }
  return {meanSpeedKmh:round(r.worldX*3.6/r.time),score:r.score,landings:r.smoothLandings,misses:r.misses,lifts:r.liftoffs}
}
function measure(chart) {
  const c=preflight(chart)
  const r=new Ride(c),delay=[],height=[],speeds=[],contact=[]
  let presses=0,release=-1,flight=0
  for(let i=1;i<=Math.floor(c.duration*60);i++) {
    const dive=steering(r)
    if(dive&&!r.diving)presses++
    if(r.grounded&&!dive&&r.diving)release=r.time
    r.advance(i/60,dive)
    if(r.events.some(e=>e.type==='jump')&&release>=0)delay.push(1000*(r.lastJump-release))
    if(!r.grounded)flight++
    if(r.events.some(e=>e.type==='perfect'||e.type==='smooth'||e.type==='miss'))contact.push(r.course.at(r.x).progress)
    if(r.events.some(e=>e.type==='jump'||e.type==='drop'||e.type==='miss'))release=-1
    height.push(r.height)
    speeds.push(r.worldSpeed)
    r.events.length=0
  }
  const {audit,checked,reference,smoothing}=c.plan
  const waves=c.plan.peaks.filter(w=>w.start>=0&&w.end<=c.duration)
  const gaps=waves.map(w=>w.end-w.start)
  const profile={
    crestIntervals:stats(gaps),descentMetres:stats(waves.map(w=>w.height-w.bottom)),
    meanIntervalChange:round(mean(gaps.slice(1).map((g,j)=>Math.abs(g-gaps[j])))),
    marked:c.sections.filter(s=>s.launch).length,lifts:r.liftoffs,returns:r.liftLandings,
    valleys:c.plan.valleys,points:r.breakdown,coast:compare(c,false),late:compare(c,true)
  }
  return {bpm:c.bpm,profile,seconds:r.time,metres:round(r.worldX),relativeMetres:round(r.x),
    meanSpeedKmh:round(r.worldX*3.6/r.time),relativeKmh:round(r.x*3.6/r.time),
    speed:stats(speeds),clearance:stats(height),percentFlying:round(flight*100/height.length),
    takeoffMs:stats(delay),landingPhase:stats(contact),
    signedCrestErrorMs:stats(reference.passes.map(p=>(p.time-p.expected)*1000)),
    divePressesPerMin:round(presses*60/r.time),presses,score:r.score,perfect:r.perfect,
    smoothing,attempts:audit.attempts,fallback:audit.fallback,removedLifts:audit.suppressed.length,...checked}
}

function reversal(lift) {
  const dV=[],dPitch=[],dY=[],arrivals=[],misses=[]
  for(const bpm of [74,90,104,121,140,159,180,207]){
    const c=steady(bpm,28,5)
    if(lift)c.sections.push({...c.sections[0],start:6.25,launch:true})
    const chart=preflight(c)
    const held=new Ride(chart),released=new Ride(chart)
    let step=0
    while(held.time<20){
      let diving=steering(held)
      if(!held.grounded&&(!lift||held.lastDrop>0)&&held.vy<-.01)step++
      if(step>0)diving=true
      const t=held.time+STEP
      held.advance(t,diving);released.advance(t,diving&&step<=21)
      if(step===33) {
        dV.push(released.vy-held.vy)
        dPitch.push((released.angle-held.angle)*180/Math.PI)
        dY.push(released.y-held.y)
        break
      }
    }
    if(step!==33)throw Error('Missing reversal at '+bpm+' BPM')
    for(const [ride,input] of [[held,true],[released,false]]){
      for(let j=0;j<1200&&!ride.grounded;j++)ride.advance(ride.time+STEP,input)
      misses.push(ride.misses)
    }
    arrivals.push(1000*(released.time-held.time))
  }
  return {deltaVerticalSpeed100ms:stats(dV),deltaPitchDegrees100ms:stats(dPitch),
    deltaHeight100ms:stats(dY),addedFlightMs:stats(arrivals),misses:misses.reduce((a,b)=>a+b,0)}
}
const inputs=opt('--pcm',null)
const source=inputs?records(inputs):Object.fromEntries([80,110,128,160,190].map(bpm=>[String(bpm),steady(bpm,124)]))
const tracks={}
for(const [song,c] of Object.entries(source)) {
  const x=tracks[song]=measure(c)
  console.log(song,x.bpm,x.meanSpeedKmh,x.relativeKmh,x.takeoffMs.median,x.divePressesPerMin,x.percentFlying,x.maxHeight.toFixed(2),x.perfect+'/'+x.landings,'retries',x.attempts-1)
}
const reversals={jump:reversal(false),musicalLift:reversal(true)}
for(const [name,v] of Object.entries(reversals))console.log(name,v.deltaVerticalSpeed100ms.median,v.deltaPitchDegrees100ms.median,v.addedFlightMs.median,v.misses)
const report={method:'Reference control at 60 Hz, with no boosts. The marked-crest controller holds gold ramps to the lip where supported. Coast uses no inputs. Late delays grounded releases by 150 ms. Complete wave intervals only. Air reversal after 175 ms of diving at the apex. Positive delta indicates a higher released board than the held board 100 ms later.',tracks,reversals}
const out=opt('--out',null)
if(out)save(out,JSON.stringify(report,null,2)+'\n')
