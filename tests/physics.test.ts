import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Course } from '../src/course.ts'
import { STEP, MAX_MULTIPLIER, Ride } from '../src/physics.ts'
import { randomStream } from '../src/math.ts'
import { analyze } from '../src/analysis.ts'
import { ideal, simulate, steady } from './helpers.ts'

test('Every slope is continuous, has a level tangent at joins and meets the beat timeline',()=>{
  for(const bpm of [78,84,92,93,110,138,168,178]) {
    const chart=steady(bpm)
    const course=new Course(chart)
    assert.ok(Math.abs(course.timeline(0).x)<1e-8)
    for(let i=1;i<course.arcs.length;i++) {
      const arc=course.arcs[i],prev=course.arcs[i-1]
      assert.ok(Math.abs(prev.x+prev.dx-arc.x)<1e-7)
      assert.ok(Math.abs(prev.end-arc.start)<1e-7)
      assert.ok(Math.abs(prev.y+prev.dy-arc.y)<1e-7)
      const a=course.at(arc.x-.00001),b=course.at(arc.x+.00001)
      assert.ok(Math.abs(a.y-b.y)<.00001)
      assert.ok(Math.abs(a.slope)<.0001&&Math.abs(b.slope)<.0001)
      assert.ok(arc.dx>6)
      if(!(i%2))assert.ok(Math.abs(course.timeline(arc.start).x-arc.x)<.001)
    }
    const marks=course.markers(0,84)
    assert.ok(marks.length>=5)
    marks.forEach((m,i)=>{
      assert.equal(m.strong,i%4===0)
      assert.ok(Math.abs(course.at(m.x).y-m.y)<.001)
    })
  }
})
test('A measured change in energy affects pace and wave height',()=>{
  const quiet=steady(),loud=steady()
  for(const curve of [quiet.energy,quiet.sparkle,quiet.bass])curve.fill(.05)
  for(const curve of [loud.energy,loud.sparkle,loud.bass])curve.fill(.95)
  quiet.sections[0].energy=.11
  loud.sections[0].energy=.91
  const slow=new Course(quiet),fast=new Course(loud)
  assert.ok(fast.at(0).y>slow.at(0).y+2)
  assert.ok(fast.timeline(0).pace>slow.timeline(0).pace+2)
})
test('Diving at the apex chains downhill landings. Idle or always held earns no free score',()=>{
  const c=steady()
  const {ride:r,events}=simulate(c,ideal)
  assert.ok(r.smoothLandings>=15&&r.smoothLandings<21)
  assert.equal(r.misses,0)
  assert.equal(r.smoothLandings,r.bestChain)
  assert.ok(r.perfect>=1)
  assert.ok(r.bestChain>MAX_MULTIPLIER)
  assert.equal(r.multiplier,MAX_MULTIPLIER)
  assert.equal(r.score,events.reduce((a,e)=>a+e.points,0))
  assert.ok(r.score>r.smoothLandings*1100)
  assert.equal(simulate(c,()=>false).ride.score,0)
  assert.equal(simulate(c,()=>true).ride.score,0)
})
test('Off-beat taps have no reward and boosts recharge with the local wave',()=>{
  const chart=steady(120,12),r=new Ride(chart)
  r.advance(.25,false)
  assert.equal(r.boost(),false)
  assert.equal(r.events.at(-1)?.type,'offbeat')
  assert.equal(r.score,0)
  r.advance(.5,true)
  assert.equal(r.boost(),true)
  assert.equal(r.boost(),false)
  assert.equal(r.nextBoostBeat,1+r.chargeBeats)
  r.advance(1,false)
  assert.equal(r.boost(),false)
  const recharge=chart.beats[r.nextBoostBeat]
  const span=r.course.timeline(.5).span
  assert.ok(Math.abs((recharge-.5)-span)<=30/chart.bpm+.001)
  r.advance(2.5,false)
  assert.equal(r.boost(),false)
  r.advance(recharge,false)
  assert.equal(r.boost(),true)
  assert.equal(r.boosts,2)
  assert.ok(r.chargeBeats>4)
  const triple=new Ride(steady(100,16,3))
  triple.advance(.6,true)
  assert.equal(triple.boost(),true)
  assert.equal(triple.chargeBeats,6)
  assert.equal(triple.nextBoostBeat,7)
  assert.ok(r.lastTrick>0)
})
test('A missed approach breaks the combo and costs speed while the clock keeps advancing',()=>{
  const c=steady(123,36)
  const rng=randomStream(7615)
  let missed=0,roughRuns=0
  // A single clumsy ride may now recover cleanly. Include its exact input
  // schedule first and then continue the same seeded stream across riders.
  for(let trial=0;trial<16;trial++){
    const r=new Ride(c)
    let dive=false
    for(let i=0;i<36*120;i++){
      if(r.bestChain<3)dive=ideal(r)
      else if(i%53===0)dive=rng()>.5
      r.advance((i+1)*STEP,dive)
      if(r.events.some(e=>e.type==='miss')){
        assert.equal(r.chain,0)
        assert.ok(r.vx<r.course.timeline(r.time).pace)
        missed++
      }
      r.events.length=0
    }
    if(r.misses)roughRuns++
    assert.ok(r.bestChain>=3)
    assert.ok(Math.abs(r.time-c.duration)<.01)
  }
  assert.ok(missed>0&&roughRuns>0&&roughRuns<16)
})
test('Fixed-step simulation is identical across render frame rates given the same input timeline',()=>{
  const c=steady(148,39)
  c.sections.push({...c.sections[0],start:15,launch:true})
  const atRate=(hz:number)=>{
    const r=new Ride(c)
    for(let i=0;i<c.duration*4;i++){
      const dive=i%7<3
      for(let j=1;j<=hz/4;j++)r.advance(i/4+j/hz,dive)
    }
    return [r.time,r.x,r.y,r.vx,r.vy,r.score,r.events,r.bestChain,r.lastDrop]
  }
  assert.deepEqual(atRate(20),atRate(60))
  assert.deepEqual(atRate(60),atRate(144))
})
test('No tunnelling, backward motion or end-of-song failure under irregular controls and musical launches',()=>{
  const rng=randomStream(906313)
  const charts=[analyze(new Float32Array(12001),12000)]
  for(let bpm=76;bpm<=178;bpm+=3){
    const c=steady(bpm,28.87)
    for(const t of [3.2,12.7,21.5,26.8])c.sections.push({...c.sections[0],start:t,launch:true})
    c.seed=Math.floor(rng()*1e8)
    charts.push(c)
  }
  for(const c of charts) {
    const r=new Ride(c)
    let t=0,dive=false
    while(t<c.duration){
      if(rng()<.13)dive=!dive
      if(rng()<.084)r.boost()
      const prev=r.x
      t+=.028+rng()*.106
      r.advance(t,dive)
      assert.ok(Number.isFinite(r.x+r.y+r.vx+r.vy+r.angle))
      assert.ok(r.x>=prev&&r.vx>0)
      assert.ok(r.height>=-1e-6&&r.height<46)
      assert.ok(r.x<r.course.arcs.at(-1)!.x)
    }
    assert.ok(Math.abs(r.time-c.duration)<STEP+.00001)
    const takes=r.events.filter(e=>e.type==='drop')
    assert.ok(takes.length<=r.course.lifts.length)
    for(const event of takes){
      assert.ok(Math.abs(event.offset!)<=.24)
      assert.ok(r.course.lifts.some(p=>event.at>=p.time-1e-8&&event.at-p.time<=.21))
      assert.ok(event.points>0)
    }
  }
})
