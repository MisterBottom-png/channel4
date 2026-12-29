import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Course } from '../src/course.ts'
import { CURRENT } from '../src/swell.ts'
import { Ride } from '../src/physics.ts'
import { preflight } from '../src/prepare.ts'
import { FAST,SLOW } from '../src/terrain.ts'
import { ideal,steady } from './helpers.ts'
import { alignment } from '../src/audit.ts'

test('Moving knots stay joined, travel past scenery and return exactly on schedule',()=>{
  const course=new Course(steady(111,90,7))
  for(let i=1;i<course.arcs.length-1;i++){
    const a=course.arcs[i]
    if(a.dy<0){
      assert.ok(Math.abs(course.arc(i,a.start).x-a.x)<1e-8)
      const x=course.arc(i,a.start-.71).x
      assert.ok(x<a.x-.98)
      const y=course.arc(i,a.start-.71).y
      course.arc(i,a.start+6)
      assert.equal(course.arc(i,a.start-.71).y,y)
    }
    for(let j=0;j<40;j++){
      const t=a.start+2.9*Math.sin(j)
      course.setTime(t)
      const b=course.arc(i),c=course.arc(i+1)
      assert.ok(Math.abs(b.x+b.dx-c.x)<1e-8)
      assert.ok(Math.abs(b.y+b.dy-c.y)<1e-8)
      assert.ok(b.dx>9&&Math.abs(Math.PI*b.dy/(2*b.dx))<1.075)
      assert.ok(CURRENT+b.vx0>1.5)
      const left=course.at(c.x-.00001),right=course.at(c.x+.00001)
      assert.ok(Math.abs(left.slope-right.slope)<.00001)
      assert.ok(Math.abs(left.velocity-right.velocity)<.00001)
      assert.ok(Math.abs(left.y-right.y)<.000001)
    }
  }
})

test('Surface velocity agrees with finite differences on moving up and downhill faces',()=>{
  const c=new Course(steady(172,46))
  for(let t=0;t<45;t+=.041){
    const x=c.timeline(t).x
    c.setTime(t)
    const v=c.at(x).velocity
    c.setTime(t-.0001)
    const lo=c.at(x).y
    c.setTime(t+.0001)
    const hi=c.at(x).y
    assert.ok(Math.abs((hi-lo)/.0002-v)<.00025)
  }
})

test('Phrases steer the coarse rhythm, with no beat-count requirement',()=>{
  for(const [bpm,n] of [[61,5],[89,3],[128,4],[174,7],[218,11]]){
    const chart=steady(bpm,72,n)
    for(let i=0;i<10;i++)chart.phrases.push({section:0,start:i*7.2,end:(i+1)*7.2,cadence:.8,contour:0})
    const c=preflight(chart)
    const {holds,passes}=c.plan!.reference!
    const links=alignment(c).filter(x=>x.type==='phrase')
    assert.ok(links.filter(l=>l.status==='aligned').length>=7)
    assert.ok(holds.length*60/c.duration<20)
    assert.ok(passes.length>=Math.floor(c.duration/SLOW)-1&&passes.length<=c.duration/FAST)
    assert.ok(passes.every(p=>Math.abs(p.expected-p.time)<.012))
    assert.ok(c.plan!.reference!.contacts.every(x=>x.phase>.18&&x.phase<.82))
    assert.equal(c.plan!.checked!.misses,0)
  }
})

test('A musical lift leaves a full downhill landing zone even on early and held dives',()=>{
  const chart=steady(135,45,5)
  for(const t of [6.8,20.2,34.4])chart.sections.push({...chart.sections[0],start:t,launch:true})
  const c=preflight(chart)
  for(const policy of ['hold','release','early','boost','late','apex']){
    const r=new Ride(c)
    let drops=0,flight=-1,boost=false
    const contacts=[]
    for(let k=1;k<=c.duration*60;k++){
      let down=ideal(r)
      if(flight>=0){
        if(policy==='hold')down=true
        if(policy==='release')down=false
        if(policy==='early')down=r.time-flight>.65
        if(policy==='late')down=r.vy < -7
        if(policy==='boost'&&!boost&&r.time-flight>1.29)boost=r.boost()
      }
      r.advance(k/60,down)
      if(r.events.some(e=>e.type==='drop')){
        flight=r.time;boost=false;drops++
      }
      if(flight>=0&&r.grounded){
        const p=r.course.at(r.x)
        assert.ok(p.slope<-.085)
        assert.ok(p.progress>.18&&p.progress<.82)
        contacts.push(p.progress)
        flight=-1
      }
      r.events.length=0
    }
    assert.equal(drops,3)
    assert.equal(contacts.length,3)
    if(policy==='early')assert.ok(contacts.every(x=>x<.43))
    if(policy==='release')assert.ok(contacts.every(x=>x>.48))
  }
})

test('A marked ramp requires a deliberate release. A held button earns nothing',()=>{
  const chart=steady(135,184,5)
  for(let t=6;t<178;t+=16)chart.sections.push({...chart.sections[0],start:t,launch:true})
  const c=preflight(chart)
  assert.equal(c.plan!.audit!.suppressed.length,0)
  for(const pressed of [false,true]){
    const r=new Ride(c)
    r.advance(c.duration,pressed)
    assert.equal(r.course.lifts.length,11)
    assert.equal(r.events.filter(e=>e.type==='drop').length,0)
    assert.equal(r.bestChain,0)
    assert.equal(r.score,0)
    assert.ok(r.grounded||r.height>=0)
  }
  const rider=new Ride(c)
  for(let i=1;i<=c.duration*60;i++)rider.advance(i/60,ideal(rider))
  assert.equal(rider.liftoffs,11)
  assert.equal(rider.liftLandings,11)
  assert.equal(rider.misses,0)
  assert.ok(rider.bestChain>=30&&rider.score>10000)
})
