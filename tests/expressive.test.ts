import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { scenePulse, rhythm, type Chart } from '../src/analysis.ts'
import { Ride, boostGrade, hitWindow } from '../src/physics.ts'
import { preflight } from '../src/prepare.ts'
import { CRUISE,FAST,SLOW,terrain } from '../src/terrain.ts'
import { Course } from '../src/course.ts'
import { structure } from '../src/music/structure.ts'
import { context } from '../src/music/context.ts'
import { features } from '../src/music/features.ts'
import { timingFor, timingSpans } from '../src/music/timing.ts'
import { observe } from '../src/ride-log.ts'
import { steady } from './helpers.ts'

const sec=46
const pcm=new Float32Array(sec*12000)
const attacks=[.47,1.3,2.77,3.54,5.21,6.91,7.88,10.43,12.31,13.89,14.74,16.58,18.16,19.94,21.5,23.53,26.75,28.42,30.23,31.05,32.45,35.81,37.31,39.14,42.84,44.38]
for(const t of attacks){
  for(let i=0;i<5000;i++)pcm[Math.round(t*12000)+i]=Math.sin(i*.108)*Math.exp(-i*.0011)
}
const f=features(pcm,12000)
function free(bpm:number):Chart{
  const c=steady(bpm,sec,5)
  for(const p of c.tempo)p.confidence=.03
  c.pulseConfidence=.03
  const t=timingFor(f,c)
  return {...c,...f,...t,...structure(f,context(f),c,c,true,t)}
}
test('An arbitrary navigation grid cannot change free phrasing, markers, speed or geometry',()=>{
  const a=free(63),b=free(178)
  assert.ok(a.beatWeight.every(v=>v===0))
  assert.ok(a.attacks.length>=attacks.length*.86)
  assert.ok(attacks.filter(t=>a.attacks.some(n=>Math.abs(t-n.time)<.08)).length>20)
  assert.deepEqual(a.sections,b.sections)
  assert.deepEqual(a.cues,b.cues)
  assert.deepEqual(a.phrases,b.phrases)
  const x=preflight(a),y=preflight(b)
  assert.deepEqual(x.plan,y.plan)
  const inside=x.plan!.peaks.filter(w=>w.start>0&&w.start<sec)
  assert.ok(inside.filter(w=>w.source==='attack').length>=3)
  assert.ok(!inside.some(w=>w.source==='beat'||w.source==='bar'))
  const courses=[x,y].map(c=>new Course(c))
  const lights=courses.map(c=>c.markers(0,c.timeline(sec).x))
  assert.deepEqual(lights[0],lights[1])
  assert.ok(lights[0].length&&lights[0].every(m=>m.beat===null&&!m.strong))
  for(let t=0;t<sec;t+=.037){
    assert.equal(courses[0].worldPosition(t),courses[1].worldPosition(t))
    const r=rhythm(a,t)
    assert.equal(r.pulse,rhythm(b,t).pulse)
    assert.equal(r.strong+r.beatPulse,0)
    assert.equal(scenePulse(r),scenePulse(rhythm(b,t)))
    assert.ok(scenePulse(r,true)<=.14)
    assert.equal(r.mode,'free')
  }
})
test('Steady and free passages crossfade, ignoring isolated dips and stray hits',()=>{
  const c=steady(120,sec)
  const input={...f,onset:c.onset,energy:c.energy}
  for(const p of c.tempo)if(p.time<11||p.time>30||p.time===21)p.confidence=0
  c.tempo[5].confidence=1
  const data=timingFor(input,c)
  assert.deepEqual(data.timing.map(s=>s.mode),['free','transition','beat','transition','free'])
  assert.deepEqual(data.timing,timingSpans(data.beatWeight,sec))
  assert.ok(data.beatWeight.every((v,i,a)=>v>=0&&v<=1&&(!i||Math.abs(v-a[i-1])<.009)))
  const chart={...c,...data}
  for(const t of [3,20,36]){
    const b=rhythm(chart,t)
    if(t===20){assert.equal(b.lock,1);assert.ok(b.pulse>.98)}
    else assert.equal(b.lock,0)
  }
  for(const t of c.beats)if(t>2&&t<sec-.01){
    const l=rhythm(chart,t-.00001),r=rhythm(chart,t+.00001)
    assert.ok(Math.abs(l.pulse-r.pulse)<.001&&Math.abs(l.strong-r.strong)<.001)
  }
})
test('Reduced response ignores beat flashes and free transitions never borrow grid phase',()=>{
  const a=steady(160,20),b=steady(65,20)
  for(const w of [0,.03,.13,.14,1]){
    a.beatWeight.fill(w);b.beatWeight.fill(w)
    for(let i=0;i<600;i++){
      const ra=rhythm(a,i/60),rb=rhythm(b,i/60)
      if(w<=.14)assert.equal(scenePulse(ra),scenePulse(rb))
      assert.equal(scenePulse(ra,true),scenePulse(rb,true))
    }
  }
})
test('A charged free press works anywhere and does not invent an offset or a beat grade',()=>{
  const c=preflight(free(120)),r=new Ride(c),log=observe(r)
  for(const t of [.25,6.218,15.25,28.78,37.26]){
    r.advance(t,false)
    const success=r.boost(t)
    log.boost(t,success)
    assert.ok(success)
    assert.equal(r.boostVerdict,'flow')
    assert.ok(Math.abs(r.readyAt-t-r.course.timeline(t).span)<1e-6)
    assert.equal(r.boost(t+.25),false)
    assert.ok(Math.abs(r.boostFill((r.readyAt+t)/2)-.5)<1e-6)
    assert.ok(r.boostReady(r.readyAt))
  }
  const record=log.complete()
  assert.equal(record.totals.grades.flow,5)
  assert.equal(record.totals.grades.offbeat,0)
  assert.ok(record.boosts.every(b=>b.accepted&&b.offset===null&&b.beat===null))
})
test('All fast tempi have narrower nested grades with identical successful thrust',()=>{
  for(const bpm of [123,128,155,168,200,224]){
    const c=steady(bpm,32)
    const d=60/bpm
    let accepted=0,best=0
    for(let i=0;i<2000;i++){
      const g=boostGrade(rhythm(c,(i/2000+6)*d))
      if(g!=='offbeat')accepted++
      if(g==='perfect')best++
    }
    assert.ok(Math.abs(accepted/2000-.39)<.004)
    assert.ok(Math.abs(best/2000-.144)<.004)
    assert.ok(2*hitWindow(d)/d<.40)
    const rows=[0,.10,.17,.28].map(x=>{
      const r=new Ride(c),t=(4+x)*d
      const success=r.boost(t)
      return [r.boostVerdict,r.score,success,r.pump] as const
    })
    assert.deepEqual(rows.map(a=>a[0]),['perfect','great','good','offbeat'])
    assert.ok(rows[0][1]>rows[1][1]&&rows[1][1]>rows[2][1]&&rows[2][1]>rows[3][1])
    assert.equal(rows[3][2],false)
    assert.ok(rows.slice(0,3).every(a=>a[3]===rows[0][3]))
  }
})


test('A crest inside the last physics step closes the route without an unreachable crossing',()=>{
  for(const tail of [.00001,.0028,.0079,.029,.079,.09]){
    const end=4*CRUISE
    const base=steady(120,end+tail)
    base.beatWeight.fill(0)
    base.timing=timingSpans(base.beatWeight,base.duration)
    base.pulseConfidence=0
    // Include a high-priority musical anchor as well as an empty ending.
    for(const strong of [false,true]){
      base.cues=strong?[{time:end,prepare:end-1,kind:'arrival',strength:1}]:[]
      base.attacks=strong?[{time:end,strength:1}]:[]
      for(const level of [0,1,2]){
        const peaks=terrain(base,level).peaks
        for(const p of peaks.filter(p=>p.start>=0&&p.start<base.duration)){
          assert.ok(p.start<=base.duration-.08)
          assert.ok(p.end-p.start>=FAST-1e-8&&p.end-p.start<=SLOW+1e-8)
        }
      }
      const c=preflight(base)
      const active=c.plan!.peaks.filter(p=>p.start>0&&p.start<c.duration)
      assert.equal(c.plan!.checked!.crossings,active.length)
      assert.equal(c.plan!.audit!.fallback,false)
      // No post-song simulation to make the final crossing.
      const r=new Ride(c),log=observe(r)
      for(let i=1;i<=Math.ceil(c.duration*60);i++)r.advance(i/60,r.grounded?r.course.at(r.x).slope<0:r.vy<0)
      const result=log.complete()
      assert.equal(result.passes.length,result.totals.scheduled)
      assert.ok(result.passes.every(x=>x.time<=c.duration))
    }
  }
})


test('A partial audio frame cannot add a dive the reference board never processed',()=>{
  for(const [bpm,seconds] of [[120,7.00325],[167,6.10325],[87.5,60.00325],[120,7.01]]){
    const c=preflight(steady(bpm,seconds))
    const r=new Ride(c),log=observe(r)
    for(let i=1;i<=Math.ceil(c.duration*60);i++)r.advance(i/60,r.grounded?r.course.at(r.x).slope<0:r.vy<0)
    const result=log.complete()
    const holds=c.plan!.reference!.holds
    assert.deepEqual(holds.map(h=>h.start),result.holds.map(h=>h.start))
    assert.ok(holds.every(h=>h.start<r.time))
    assert.equal(result.totals.presses,holds.length)
  }
})
