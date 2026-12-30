import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { rhythm, type Chart } from '../src/analysis.ts'
import { BANDS } from '../src/spectrum.ts'
import { Resonance, travelTime } from '../src/visual/resonance.ts'
import { outcrop, fallsIsland, shoreIsland } from '../src/visual/landforms.ts'
import { steady } from './helpers.ts'
import { Course } from '../src/course.ts'
import { Mesh, Box3 } from 'three'
import { direct } from '../src/visual/staging.ts'
import { routeFor,skyline } from '../src/visual/route.ts'
import { footings, datum } from '../src/visual/shore.ts'

function snapshot(c:Chart,t:number,reduced=false,field=new Resonance()){
  const {bands,tone,front,contour}=field.read(c,t,rhythm(c,t),reduced)
  return {bands:Array.from(bands),tone:Array.from(tone),front:Array.from(front),contour}
}

test('A crest of light reaches each depth in order and survives a seek',()=>{
  const chart=steady(108)
  const field=new Resonance(),peak=chart.downbeats[2]
  for(let i=0;i<travelTime.length;i++){
    const t=peak+travelTime[i]
    const first=snapshot(chart,t)
    assert.equal(first.front.indexOf(Math.max(...first.front)),i)
    snapshot(chart,t+23,false,field)
    assert.deepEqual(snapshot(chart,t,false,field),first)
  }
})

test('Isolated instruments drive independent bands, with no beat in free time or fast flashing',()=>{
  const a=steady(86),b=steady(171)
  for(const c of [a,b]){
    c.beatWeight.fill(0)
    c.spectrum=Float32Array.from({length:25*c.duration*BANDS.length},(_,i)=>i%BANDS.length===11?.8:0)
  }
  for(const t of [3,3.126,12.48,23]){
    const x=snapshot(a,t)
    assert.deepEqual(x,snapshot(b,t))
    assert.ok(x.bands[11]>.79)
    assert.equal(x.bands.filter(Boolean).length,1)
  }
  const quick=steady(204)
  assert.deepEqual(snapshot(quick,3).front,snapshot(quick,3.12).front)
  const quiet=steady(120)
  for(const v of [quiet.energy,quiet.expression,quiet.onset])v.fill(0)
  assert.equal(Math.max(...snapshot(quiet,4).front),0)
})

test('Reduced settings suppress every moving front and preserve section colour',()=>{
  const c=steady(117)
  c.contour.fill(.78)
  const reduced=snapshot(c,c.beats[8],true)
  assert.deepEqual(reduced.front,[0,0,0,0])
  assert.ok(reduced.contour>.7&&reduced.tone[0]>.4)
})

const headland={height:10,breadth:2.6,mouths:2,peaks:[.6,.24,.68,.44,.81,.2,.17,.6,.47],side:-1}
test('Petals and fabric have real hinges on the small islands and the waterfall cliffs',()=>{
  for(const type of ['garden','sails'] as const)for(const mesh of [shoreIsland(111,type,3,true),fallsIsland(924,type,headland)]){
    const folds=mesh.getAttribute('fold'),p=mesh.getAttribute('position')
    assert.equal(folds.count,p.count)
    assert.ok(folds.array.some(x=>x!==0))
    for(let i=0;i<p.count;i++)if(p.getY(i)<.15&&mesh.getAttribute('materialId').getX(i)===0){
      assert.equal(Math.abs(folds.getX(i))+Math.abs(folds.getY(i))+Math.abs(folds.getZ(i)),0)
    }
  }
})

test('Only open craters and actual lava streams use the molten material',()=>{
  const has=(geo:ReturnType<typeof fallsIsland>,kind:number)=>geo.getAttribute('materialId').array.includes(kind)
  for(const geo of [fallsIsland(755,'caldera',headland),shoreIsland(916,'caldera',1,true)]){
    assert.ok(has(geo,15))
    assert.ok(has(geo,0))
    assert.equal(has(geo,11),false)
  }
  const vent=shoreIsland(872,'caldera',0,true)
  assert.ok(has(vent,11)&&has(vent,15))
})

test('The route covers later sections exactly once, including a reprise beyond five minutes',()=>{
  const c=steady(135,372)
  const times=[0,63,134,229,312,372]
  c.sections=times.slice(1).map((end,i)=>({...c.sections[0],start:times[i],end,label:i%2?'B':'A'}))
  c.energy.fill(.94,13400,22900)
  c.roughness.fill(.88,13400,22900)
  c.contour.fill(.8,31200)
  const course=new Course(c)
  const route=routeFor(c,course)
  const copy=structuredClone(c)
  assert.deepEqual(route,routeFor(copy,new Course(copy)))
  assert.ok(route.length>3*1984)
  assert.ok(route.sections[2].height>route.sections[1].height)
  assert.ok(route.sections[2].sharpness>route.sections[1].sharpness)
  assert.ok(skyline(route,course.worldPosition(341))>skyline(route,course.worldPosition(295)))
  for(const s of route.sections){
    assert.equal(s.start,course.worldPosition(s.from))
    assert.equal(s.end,course.worldPosition(s.to))
    const sites=route.sites.filter(a=>a.layer==='offshore'&&a.crossing>=s.start&&a.crossing<s.end)
    assert.ok(sites.length>1)
    for(const a of sites){
      assert.equal(a.section,s.index)
      assert.ok(a.t>=s.from&&a.t<s.to)
      assert.ok(Math.abs(course.worldPosition(a.t)-a.crossing)<1.9)
    }
  }
  const inSong=route.sites.filter(a=>a.crossing>0&&a.crossing<route.length)
  assert.equal(new Set(inSong.map(a=>[a.seed,a.height,a.depth,a.yaw].join('/'))).size,inSong.length)
  assert.ok(!inSong.some(a=>inSong.some(b=>a.depth===b.depth&&Math.abs(a.x-b.x-1984)<.001)))
})

test('Spacing depends on tempo only under a trusted grid',()=>{
  const tracks=[steady(71),steady(171)]
  const spacing=(c:Chart)=>routeFor(c,new Course(c)).sections[0].spacing
  for(const c of tracks){
    c.onset.fill(.07)
    c.energy.fill(.5)
  }
  assert.ok(spacing(tracks[1])<spacing(tracks[0]))
  const free=tracks.map(c=>({...c,beatWeight:c.beatWeight.map(()=>0)}))
  assert.equal(spacing(free[1]),spacing(free[0]))
})

test('Even long sloping faces touching the waterline stay fully pinned',()=>{
  const g=shoreIsland(501,'glacier',2,true)
  footings(g)
  const p=g.getAttribute('position'),anchor=g.getAttribute('fixedBase')
  let cuts=0
  for(let i=0;i<p.count;i+=3){
    const y=[0,1,2].map(k=>p.getY(i+k)*.28)
    if(Math.min(...y)>datum||Math.max(...y)<datum)continue
    for(let k=0;k<3;k++)assert.equal(anchor.getX(i+k),1)
    cuts++
  }
  assert.ok(cuts>12)
})

test('The closest solids and their back faces leave a clear lane in cinemascope and portrait',()=>{
  const chart=steady(135,163)
  const route=routeFor(chart,new Course(chart))
  const close=route.sites.filter(x=>x.layer==='foreshore'),middle=route.sites.filter(x=>x.layer==='stacks')
  assert.ok(close.length>3&&middle.length>5)
  for(const a of [...close,...middle]){
    const rock=new Mesh(outcrop(a.seed,a.layer==='foreshore',a.variant))
    rock.rotation.y=a.yaw
    rock.position.set(a.x,0,-a.depth)
    rock.scale.set(a.breadth*a.scale,a.height*a.scale,a.scale)
    const b=new Box3().setFromObject(rock)
    assert.ok(b.max.z< -7)
    assert.ok(b.min.y<0&&b.max.y>0)
    if(a.layer==='stacks')assert.ok(a.depth>108&&a.depth<160)
    else assert.ok(a.depth<23)
  }
})

test('Only a strong, sustained arrival gets a build and release, even when quiet sections are flagged',()=>{
  function scene(loud:boolean){
    const c=steady(135,41)
    c.sections=[{...c.sections[0],end:12},{...c.sections[0],start:12,launch:true,novelty:.88}]
    c.cues=[{kind:'arrival',prepare:9.75,time:12,strength:.94}]
    c.energy.fill(.12);c.bass.fill(.07)
    if(loud){c.energy.fill(.87,1200);c.bass.fill(.68,1200)}
    return routeFor(c,new Course(c))
  }
  const quiet=scene(false),strong=scene(true)
  assert.equal(quiet.landmarks.length,0)
  assert.equal(strong.landmarks.length,1)
  assert.ok(direct(strong,0,11.75,false).gather>.67)
  const peak=direct(strong,1,12,false)
  assert.equal(peak.age,0)
  assert.ok(peak.release>.65)
  assert.ok(direct(strong,1,13,false).age>0)
  assert.equal(direct(strong,1,14.4,false).strength,0)
  assert.deepEqual(direct(strong,1,12,false),peak)
  const a=direct(strong,0,11.9999,false),b=direct(strong,1,12.0001,false)
  assert.ok(Math.abs(a.turn-b.turn)+Math.abs(a.rise-b.rise)+Math.abs(a.frame-b.frame)<.001)
  for(const time of [11.5,12,12.12]){
    const q=direct(strong,1,time,true)
    assert.equal(q.strength+q.release+q.gather+Math.abs(q.turn)+Math.abs(q.rise)+Math.abs(q.frame),0)
  }
})
