import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { steady } from './helpers.ts'
import { Ride,STEP } from '../src/physics.ts'
import { preflight } from '../src/prepare.ts'
import { observe,reviewStats } from '../src/ride-log.ts'

test('Per-step observation cannot change a ride, even when frames are grouped',()=>{
  const chart=preflight(steady(135,85,5))
  const original=JSON.stringify(chart.plan)
  const plain=new Ride(chart),watched=new Ride(chart),log=observe(watched)
  const frames=[.008,.026,.13,.017,.024,.25,.053,.001,1.4]
  const contacts=[]
  for(let i=0,t=0;t<chart.duration;i++){
    t+=frames[i%frames.length]
    const press=i%6<3
    for(const rider of [plain,watched])rider.advance(t,press)
    if(i%8===0&&t<chart.duration){
      const hit=watched.boost(t)
      assert.equal(plain.boost(t),hit)
      log.boost(t,hit)
    }
    for(const field of ['x','y','vx','vy','grounded','time','score','chain','misses','boosts'] as const)assert.equal(watched[field],plain[field])
    assert.deepEqual(watched.events,plain.events)
    contacts.push(...plain.events.filter(e=>['miss','perfect','smooth'].includes(e.type)))
    watched.events.length=plain.events.length=0
  }
  const record=log.complete()
  assert.equal(watched.observeStep,undefined)
  assert.equal(record.passes.length,chart.plan!.reference!.passes.length)
  assert.ok(record.passes.every(x=>Number.isFinite(x.time+x.height)&&Math.abs(x.expected-x.time)<.07))
  assert.equal(record.contacts.length,contacts.length)
  assert.equal(record.totals.within70ms,record.passes.length)
  assert.equal(record.totals.smooth+record.totals.misses,record.contacts.length)
  assert.equal(record.boosts.filter(b=>b.accepted).length,plain.boosts)
  assert.ok(record.boosts.length>plain.boosts)
  assert.ok(record.boosts.every(b=>b.time-b.beat===b.offset&&chart.beats.includes(b.beat)))
  assert.equal(record.totals.score,plain.score)
  assert.equal(JSON.stringify(chart.plan),original)
})
test('Recorded holds, down-slope contacts and offsets agree with a live reference run',()=>{
  const chart=preflight(steady(128,70,7))
  const r=new Ride(chart),logger=observe(r)
  for(let i=1;i<=chart.duration*60;i++){
    const hold=r.grounded?r.course.at(r.x).slope<0:r.vy<0
    r.advance(i/60,hold)
    r.events.length=0
  }
  const snapshot=logger.complete(),ref=chart.plan!.reference!
  assert.equal(snapshot.holds.length,ref.holds.length)
  assert.equal(snapshot.contacts.length,ref.contacts.length)
  for(const [i,h] of snapshot.holds.entries()){
    assert.ok(Math.abs(h.start-ref.holds[i].start)<1e-8)
    assert.ok(Math.abs(h.end-ref.holds[i].end)<STEP+.00001)
  }
  for(const [i,p] of snapshot.passes.entries()){
    assert.ok(Math.abs(p.time-ref.passes[i].time)<STEP)
    assert.equal(p.expected,ref.passes[i].expected)
  }
  assert.ok(reviewStats(snapshot,chart.duration).includes('70 ms'))
})
test('A very short ride and multiple calls at the same clock instant produce no spurious holds',()=>{
  const c=preflight(steady(90,1.2,3))
  const r=new Ride(c),logger=observe(r)
  r.advance(0,true)
  r.advance(0,false)
  r.advance(.2,false)
  r.advance(.2,true)
  r.advance(.9,false)
  r.advance(2,false)
  const t=logger.complete()
  assert.equal(t.totals.presses,0)
  assert.equal(t.totals.medianOffsetMs,null)
  assert.equal(t.passes.length,0)
  assert.ok(!reviewStats(t,c.duration).includes('NaN'))
})
