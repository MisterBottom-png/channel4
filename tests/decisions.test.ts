import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { impulseSequence, steady } from './helpers.ts'
import { preflight } from '../src/prepare.ts'
import { Ride, STEP } from '../src/physics.ts'
import { observe } from '../src/ride-log.ts'
import { genuineBeat } from '../src/arrange.ts'
import { courseKey, recordScore, libraryRecord } from '../src/record.ts'
import { Course } from '../src/course.ts'
import { FAST } from '../src/terrain.ts'

test('Event provenance retains source times, real competitors and achieved reference passages',()=>{
  const chart=impulseSequence(142,31,true)
  const events=chart.listening!.story.events
  const original=JSON.stringify(events)
  const p=preflight(chart).plan!
  assert.equal(JSON.stringify(events),original)
  const rows=p.decisions!
  assert.ok(rows.length>8)
  assert.equal(rows.length,events.length)
  const taken=new Set<number>()
  for(const [i,d] of rows.entries()){
    assert.equal(d.event,events[i].id)
    assert.equal(d.intended,events[i].peak)
    if(d.action==='crest'||d.action==='launch'){
      assert.ok(d.planned!=null&&d.planned>0&&d.planned<chart.duration)
      assert.ok(!taken.has(d.planned))
      taken.add(d.planned)
    }
    if(d.planned!=null){
      assert.equal(d.passed,p.reference!.passes.find(x=>x.expected===d.planned)!.time)
      assert.ok(Math.abs(d.passed!-d.planned)<=.07)
    }else assert.equal(d.passed,null)
    if(d.conflict!==undefined)assert.ok(Math.abs((d.proposed??d.intended)-d.conflict)<FAST)
    if(d.competitor!==undefined)assert.equal(rows[d.competitor].planned,d.conflict??d.planned)
    if(d.marker!==undefined)assert.equal(d.marker,genuineBeat(chart,d.intended)?.time)
    if(d.release!==undefined)assert.ok(Math.abs(p.reference!.releases![d.release].input-d.intended)<=.07)
  }
  assert.ok(taken.size>0)
  assert.ok(rows.some(x=>x.reason==='spacing'||x.reason==='higher priority'))
})

test('Signed ordinary release time is the moving bottom crossing, not the crest or contact',()=>{
  const c=preflight(steady(132,36))
  for(const delay of [-.135,0,.165]){
    const r=new Ride(c),log=observe(r)
    const holds=c.plan!.reference!.holds
    for(let i=1;i<=c.duration*120;i++){
      const t=r.time
      const hold=holds.some(h=>t>=h.start-1e-6&&t<h.end+delay-1e-6)
      r.advance(i/120,hold)
    }
    const recap=log.complete()
    const rows=recap.releases!
    assert.equal(rows.reduce((n,x)=>n+x.points,0),r.breakdown.releases)
    assert.equal(rows.reduce((n,x)=>n+x.timingPoints,0),r.breakdown.rhythm)
    assert.ok(rows.length>=6)
    const first=rows[0]
    assert.ok(Math.abs(first.offset!-delay)<.04)
    assert.ok(Math.abs(first.input+STEP-first.time)<1e-7)
    assert.equal(first.offset,first.input-first.valley!)
    assert.equal(first.beatOffset,first.time-first.beat!)
    assert.ok(first.beat!>=0&&first.beat!<c.duration)
    assert.ok(rows.some(x=>x.result==='perfect'&&x.offset!=null&&Math.abs(x.offset-delay)<.07))
    assert.ok(rows.every(x=>x.result!=='pending'))
    assert.equal(r.releaseListener,undefined)
  }
})

test('Replaced taps cannot double pay and unrelated targets have no signed beat offsets',()=>{
  const base=steady(160,20.23)
  assert.equal(genuineBeat(base,base.duration-.002),null)
  base.beatWeight.fill(0)
  const c=preflight(base)
  const rider=new Ride(c),log=observe(rider)
  for(let i=1;i<=c.duration*60;i++){
    const t=i/60
    const press=t<.8?i%8!==0:rider.referenceDive()
    rider.advance(t,press)
    if(i===90)log.boost(t,rider.boost(t))
  }
  const recap=log.complete()
  const changed=recap.releases!.filter(r=>r.result==='replaced')
  assert.ok(changed.length>0&&changed.every(r=>!r.points&&!r.timingPoints))
  assert.ok(recap.releases!.every(r=>!r.rhythmic&&r.beat===null&&r.beatOffset===null))
  assert.ok(recap.boosts.every(b=>b.beat===null&&b.offset===null))
})

test('Best scores use opportunities, timing and profile. Preserve prior records read-only.',()=>{
  const c=preflight(steady(115,24))
  const original=new Course(c),key=courseKey(original)
  original.setTime(1.7)
  original.at(6)
  assert.equal(courseKey(original),key)
  assert.equal(courseKey(new Course({...c,scenerySeed:999999})),key)
  const again=preflight(structuredClone(c))
  assert.equal(courseKey(new Course(again)),key)
  for(const variant of ['beat','ramp','apex','blend','profile','recharge']){
    const v=structuredClone(c)
    if(variant==='beat')v.beats[2]+=.017
    if(variant==='ramp')v.plan!.peaks[11].source='lift'
    if(variant==='apex')v.plan!.peaks[12].height+=.1
    if(variant==='blend')v.beatWeight[1]=0
    if(variant==='profile')v.tracking.neural=true
    if(variant==='recharge')v.beats[v.beats.length-6]+=.007
    assert.notEqual(courseKey(new Course(v)),key)
  }
  const prefs=new Map([['best.track3','500'],['best.v3.track3','800']])
  const read=(k:string)=>prefs.get(k)??null
  const write=(k:string,v:string)=>prefs.set(k,v)
  assert.deepEqual(libraryRecord(read,3),{best:800,old:true})
  const track={id:'track3',index:3,local:false}
  assert.deepEqual(recordScore(read,write,original,140,track),{record:140,saved:0,previous:500,legacy:800})
  assert.equal(recordScore(read,write,original,90,track).record,140)
  assert.deepEqual(libraryRecord(read,3),{best:140,old:false})
  assert.equal(prefs.get('best.v3.track3'),'800')
  const local={index:-1,id:'local-PRIVATE-TEST',local:true}
  assert.equal(recordScore(read,write,original,200,local).saved,140)
  assert.ok(!JSON.stringify([...prefs]).includes('PRIVATE'))
  assert.equal(prefs.size,4)
})

test('The inverse valley fit keeps both moving slope envelopes and all marked approaches',async()=>{
  const {fitFace,terrain}=await import('../src/terrain.ts')
  const {RUN_MARGIN,RISE_MARGIN}=await import('../src/swell.ts')
  const music=steady(176,65)
  const s=music.sections[0]
  music.sections=[{...s,end:21},{...s,start:21,end:48,launch:true},{...s,start:48}]
  const p=terrain(music),verified=preflight(music).plan!
  assert.equal(verified.smoothing,0)
  assert.equal(verified.audit!.fallback,false)
  assert.deepEqual(verified.peaks.map(w=>w.start),p.peaks.map(w=>w.start))
  const lift=p.peaks.findIndex(w=>w.source==='lift')
  assert.ok(lift>0)
  for(const i of [lift-1,lift,lift+1])assert.deepEqual(verified.peaks[i],p.peaks[i])
  assert.ok(verified.valleys!.after70ms>=verified.valleys!.before70ms)
  const changed=verified.valleys!.changes
  assert.ok(changed.length>0)
  for(const row of changed){
    assert.equal(p.peaks[row.index].split,row.from)
    assert.equal(verified.peaks[row.index].split,row.to)
    assert.ok(music.beats.includes(row.target)&&row.target<music.duration)
    assert.ok(row.fill>=0&&row.fill<=.510001)
  }
  for(const [i,w] of p.peaks.entries()){
    if(!p.peaks[i+1])break
    for(const ratio of [.1,.32,.412,.527,.614,.85]){
      const f=fitFace(w,p.peaks[i+1],ratio)
      assert.ok(Math.abs(f.split-w.split)<=.086001)
      assert.ok(f.split>=.39&&f.split<=.61)
      for(const [a,run,skew] of [[w,w.dx*f.split,f.downCurve],[p.peaks[i+1],w.dx*(1-f.split),f.upCurve]] as const){
        assert.ok(run>=11.62-1e-6)
        const envelope=(a.height-f.bottom+RISE_MARGIN)*(1+skew**2)/(run-RUN_MARGIN)
        assert.ok(envelope<=.680001)
      }
    }
  }
})
