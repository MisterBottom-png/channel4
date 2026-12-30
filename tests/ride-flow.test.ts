import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Course } from '../src/course.ts'
import { Ride, STEP, type RideEvent } from '../src/physics.ts'
import { preflight } from '../src/prepare.ts'
import { observe } from '../src/ride-log.ts'
import { airValue, multiplierFor, releaseValue, takeoffValue, MAX_MULTIPLIER } from '../src/scoring.ts'
import { rhythm } from '../src/analysis.ts'
import { terrain } from '../src/terrain.ts'
import { routeFor } from '../src/visual/route.ts'
import { crestCue } from '../src/visual/beacon.ts'
import { Resonance } from '../src/visual/resonance.ts'
import { simulate, steady } from './helpers.ts'

function marked(){
  const c=steady(120,49,5)
  const section=c.sections[0]
  c.sections=[0,12,22,32,42].map((start,i,all)=>({...section,start,
    end:all[i+1]??49,label:i%2?'B':String(i),launch:i%2===1}))
  return preflight(c)
}

function releaseAt(delta:number,boost=false){
  const r=new Ride(marked())
  const log=observe(r)
  const events:RideEvent[]=[]
  let links=0
  for(let i=1;i<=r.chart.duration*120;i++){
    const q=r.nextLift
    const down=q&&r.time>=q.from&&r.grounded?
      r.time+STEP+1e-8<q.time+delta:r.referenceDive()
    if(boost&&r.lifting&&r.air>.32&&r.boostReady()&&rhythm(r.chart,r.time).distance<.008){
      const t=r.time
      log.boost(t,r.boost())
    }
    const before=r.score
    r.advance(i/120,down)
    for(const e of r.events)if(e.type==='drop')links=r.chain
    if(r.lifting){
      assert.equal(r.chain,links)
      assert.ok(r.score>=before)
      assert.ok(!r.grounded)
    }
    events.push(...r.events.splice(0))
  }
  return {r,events,trace:log.complete()}
}

test('Marked crests require a pumped, timed release and never launch a passive board',()=>{
  const {r,trace}=releaseAt(0)
  assert.equal(r.course.lifts.length,2)
  assert.equal(r.liftoffs,2)
  assert.equal(r.liftLandings,2)
  assert.ok(trace.flights.every(f=>f.takeoffAt!==null&&Math.abs(f.offset!)<=STEP))
  for(const delta of [-.213,.192]){
    const q=releaseAt(delta)
    assert.equal(q.r.liftoffs,2)
    assert.ok(q.trace.flights[0].takeoff<trace.flights[0].takeoff)
    assert.ok(q.trace.flights.every(f=>Math.abs(f.offset!-delta)<=STEP+.00001))
  }
  for(const delta of [-.32,.29]){
    const q=releaseAt(delta)
    assert.equal(q.r.liftoffs,0)
    assert.equal(q.r.breakdown.airtime,0)
    assert.equal(q.r.lastLateLift>0,delta>0)
    assert.ok(q.trace.flights.every(f=>f.result==='passed'&&f.takeoffAt===null))
  }
  for(const held of [true,false]){
    const passive=simulate(r.chart,()=>held).ride
    assert.equal(passive.liftoffs+passive.score+passive.bestChain,0)
  }
  const short=new Ride(r.chart)
  short.advance(11.93,false)
  short.advance(12,true)
  short.advance(12.4,false)
  assert.equal(short.liftoffs,0)
})

test('The crest signal follows real charge, confirmed release, launch and expiry',()=>{
  const chart=marked()
  const ride=new Ride(chart),peak=ride.nextLift.time
  const to=(delta:number,held:boolean)=>{ride.advance(peak+delta,held);return crestCue(ride)}
  assert.equal(crestCue(ride),undefined)
  ride.advance(ride.nextLift.from,false)
  assert.equal(to(-.42,true)?.phase,'hold')
  assert.equal(to(-.26,true)?.phase,'hold')
  assert.equal(to(-.23,true)?.phase,'release')
  assert.equal(to(-.17,false)?.phase,'ready')
  assert.equal(ride.primed,true)
  assert.equal(to(.02,false),undefined)
  assert.equal(ride.lifting,true)

  const late=new Ride(chart)
  late.advance(peak-.33,true)
  assert.equal(crestCue(late)?.phase,'hold')
  late.advance(peak+.19,true)
  assert.equal(crestCue(late)?.phase,'release')
  late.advance(peak+.23,true)
  assert.equal(crestCue(late),undefined)
  assert.equal(late.liftoffs,0)

  const idle=new Ride(chart)
  idle.advance(peak,false)
  // A passive board has already left the wave and cannot be prompted to let go.
  assert.equal(crestCue(idle)?.phase,'early')
  idle.advance(peak+.10,true)
  assert.notEqual(crestCue(idle)?.phase,'release')
})

test('Flight score, air ticks, separate boosts and landing receipts reconcile at every multiplier',()=>{
  const {r,events,trace}=releaseAt(0,true)
  const b=r.breakdown
  assert.ok(b.takeoff&&b.return&&b.airtime&&b.speed&&b.landings&&b.releases&&b.rhythm)
  assert.equal(Object.values(b).reduce((a,v)=>a+v,0),r.score)
  assert.equal(events.reduce((a,e)=>a+e.points,0),r.score)
  assert.deepEqual(b,trace.totals.breakdown)
  assert.equal(trace.totals.bestChain,r.bestChain)
  assert.ok(r.boosts>=2)
  for(const f of trace.flights){
    assert.ok(f.seconds>1.5&&f.landing>0)
    assert.ok(f.result==='smooth'||f.result==='perfect')
    const factor=f.takeoff/takeoffValue(1)
    assert.ok(factor>=1&&factor<=MAX_MULTIPLIER)
    assert.ok(Math.abs(airValue(f.seconds)*factor-f.airtime)<=14*factor)
  }
  const sum=(key:'takeoff'|'airtime'|'landing')=>trace.flights.reduce((a,q)=>a+q[key],0)
  assert.equal(sum('takeoff'),b.takeoff)
  assert.equal(sum('airtime'),b.airtime)
  assert.equal(sum('landing'),b.return)
  assert.equal(events.filter(e=>e.type==='drop').length,2)
  assert.ok(events.filter(e=>e.type==='airtime').length>24)
  assert.ok(takeoffValue(0)>280+110+170+95)
  assert.deepEqual([0,2,3,6,9,12,15,99].map(multiplierFor),[1,1,2,3,4,5,6,6])
})

test('A clean line beats passive speed. Delayed releases keep the ride playable but give up points',()=>{
  const c=preflight(steady(132,70,7))
  const clean=simulate(c,r=>r.referenceDive()).ride
  let release=-1
  const late=simulate(c,r=>{
    if(r.grounded&&r.diving&&!r.referenceDive()&&release<0)release=r.time+.16
    if(r.time>=release)release=-1
    return release>=0||r.referenceDive()
  }).ride
  const coast=simulate(c,()=>false).ride
  assert.equal(clean.misses,0)
  assert.ok(clean.smoothLandings>=14&&late.smoothLandings>=clean.smoothLandings-2)
  assert.ok(clean.score>late.score*1.12)
  assert.ok(clean.breakdown.releases>late.breakdown.releases)
  assert.ok(clean.worldX>coast.worldX*1.21)
  assert.equal(clean.distance,clean.worldX)
  assert.ok(Math.abs(clean.routeX-coast.routeX)<6)
  assert.ok(clean.peakSpeed>coast.peakSpeed)
  assert.equal(coast.momentum,0)
  assert.equal(coast.score,0)
})

test('Fit the real release timing without changing a crest, and never grade an unreliable beat',()=>{
  const plain=steady(123,94,5)
  const a=terrain(plain)
  const c=preflight(plain)
  const fit=c.plan!.valleys!
  assert.ok(fit.adjusted>0)
  assert.ok(fit.after70ms>fit.before70ms)
  assert.ok(fit.after70ms>.68*fit.syncable)
  assert.deepEqual(c.plan!.peaks.map(p=>[p.start,p.height,p.dx]),a.peaks.map(p=>[p.start,p.height,p.dx]))
  assert.ok(c.plan!.checked!.maxSlope<=1.075)
  assert.ok(c.plan!.checked!.maxError<.012)
  plain.beatWeight.fill(0)
  const free=preflight(plain)
  assert.equal(free.plan!.valleys!.syncable,0)
  assert.equal(free.plan!.valleys!.adjusted,0)
  const centre=rhythm(plain,.25)
  assert.deepEqual(releaseValue(0,centre),{center:1,release:170,rhythm:95})
  assert.equal(releaseValue(.38,centre).release,0)
})

test('Refrains return to their carved headland. A different melody changes the shape, even at the same seed',()=>{
  const c=marked()
  const route=routeFor(c,new Course(c))
  const repeated=route.sites.filter(s=>s.headland&&c.sections[s.section].label==='B')
  assert.equal(repeated.length,2)
  assert.equal(repeated[0].seed,repeated[1].seed)
  assert.deepEqual(repeated[0].headland,repeated[1].headland)
  assert.notEqual(repeated[0].crossing,repeated[1].crossing)
  assert.ok(route.sites.every(s=>s.altitude===0))
  const copy=structuredClone(c)
  copy.contour.fill(.8,1200,1540)
  copy.contour.fill(-.7,1540,1810)
  const other=routeFor(copy,new Course(copy)).sites.find(s=>s.headland&&s.section===1)!
  assert.notDeepEqual(other.headland!.peaks,repeated[0].headland!.peaks)
  const light=new Resonance()
  const history=light.read(copy,13,rhythm(copy,13),false).skyline.slice()
  assert.ok(Math.max(...history)-Math.min(...history)>.4)
  light.read(copy,18,rhythm(copy,18),true)
  assert.deepEqual(Array.from(light.front),[0,0,0,0])
  assert.deepEqual(light.read(copy,13,rhythm(copy,13),false).skyline,history)
})
