import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Tide } from '../src/flow.ts'
import { Ride, STEP } from '../src/physics.ts'
import { preflight } from '../src/prepare.ts'
import { steady, ideal } from './helpers.ts'
import { CURRENT } from '../src/swell.ts'

test('Fast rides travel farther through the water and past the shore without more waves',()=>{
  const slower=steady(85,120,5),faster=steady(170,120,5)
  // Hold phrasing and all band levels fixed to isolate the tempo input.
  faster.beats=slower.beats
  faster.bars=slower.bars
  faster.downbeats=slower.downbeats
  faster.accent=slower.accent
  faster.tempo=slower.tempo.map(p=>({...p,bpm:170}))
  const rides=[slower,faster].map(c=>{
    const checked=preflight(c)
    const r=new Ride(checked)
    for(let i=1;i<=c.duration*60;i++)r.advance(i/60,ideal(r))
    assert.ok(checked.plan!.checked!.maxError<.04)
    assert.equal(r.misses,0)
    assert.equal(r.distance,r.worldX)
    return r
  })
  const [a,b]=rides
  assert.ok(b.worldX>a.worldX*1.38)
  assert.ok(b.x>a.x*1.21)
  // Crests must keep their schedule. The trough moves independently to
  // align the actual release at each speed with the same beat grid.
  const crests=(r:Ride)=>r.course.arcs.filter(p=>p.dy<0).map(p=>p.start)
  assert.deepEqual(crests(b),crests(a))
  assert.equal(b.course.arcs.length,a.course.arcs.length)
  for(const ride of rides){
    const fit=ride.chart.plan!.valleys!
    assert.ok(fit.after70ms>=fit.syncable-1&&fit.after70ms>fit.before70ms)
  }
  assert.ok(b.course.worldPosition(60)>a.course.worldPosition(60)+250)
})
test('Changing tempo increases current gradually and distance integrates to the displayed rate',()=>{
  const c=steady(90,36)
  for(const p of c.tempo)if(p.time>=17)p.bpm=178
  const flow=new Tide(c)
  assert.ok(flow.speed(24)>flow.speed(13)+3)
  for(let t=-1;t<=37;t+=.022){
    const vel=(flow.displacement(t+.0001)-flow.displacement(t-.0001))/.0002
    assert.ok(vel>=CURRENT-1e-5&&vel<13)
    assert.ok(Math.abs(vel-flow.speed(t))<.0002)
    assert.ok(Math.abs(vel-flow.speed(t-STEP))<.09)
  }
  c.pulseConfidence=0
  const uncertain=new Tide(c)
  assert.ok(Math.abs(uncertain.speed(24)-uncertain.speed(13))<.01)
})

test('Charged releases leave the water quickly and keep moving on a missed beat',()=>{
  for(const tempo of [73,86,103,127,148,174,205]){
    const r=new Ride(preflight(steady(tempo,40)))
    while(r.course.at(r.x).arc.dy<0)r.advance(r.time+STEP,true)
    const valley=r.time
    assert.equal(r.pump,1)
    while(r.grounded&&r.time-valley<1)r.advance(r.time+STEP,false)
    assert.ok(!r.grounded&&r.time-valley<.28)
    r.advance(r.time+.14,false)
    assert.ok(r.height>.34)
    const previous=r.vy
    r.advance(r.time+STEP,true)
    assert.equal(r.diving,true)
    assert.ok(r.vy<previous)
    r.advance(r.time+STEP,false)
    assert.equal(r.diving,false)
  }
})

test('Both edges of a dive steer ordinary and musical launches without a snap or a crest landing',()=>{
  for(const lift of [true,false]){
    for(const bpm of [81,104,121,160,197]){
      const raw=steady(bpm,28,5)
      if(lift)raw.sections.push({...raw.sections[0],start:6.25,launch:true})
      const c=preflight(raw)
      const held=new Ride(c),released=new Ride(c)
      for(let j=1;j<2000;j++){
        const d=ideal(held)
        held.advance(j*STEP,d)
        released.advance(j*STEP,d)
        if((!lift||held.lastDrop>0)&&!held.grounded&&held.vy<0)break
      }
      assert.equal(held.grounded,false)
      if(lift)assert.ok(held.lastDrop>0)
      for(const r of [held,released])r.advance(r.time+.175,true)
      const before=released.vy
      released.advance(released.time+STEP,false)
      assert.ok(Math.abs(released.vy-before)<.3)
      released.advance(released.time+.1-STEP,false)
      held.advance(held.time+.1,true)
      assert.ok(released.angle-held.angle>.06)
      assert.ok(released.vy>held.vy+.2)
      for(const r of [held,released]){
        for(let j=0;j<800&&!r.grounded;j++)r.advance(r.time+STEP,r===held)
        const hit=r.course.at(r.x)
        assert.ok(hit.arc.dy<0&&hit.progress>.18&&hit.progress<.86)
        assert.equal(r.misses,0)
      }
      assert.ok(released.time>held.time+.04)
    }
  }
})
