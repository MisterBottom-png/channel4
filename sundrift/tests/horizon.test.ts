import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { coasts, worldFor } from '../src/visual/world.ts'
import { approach, headroom, journey, settings } from '../src/visual/horizon/journey.ts'
import { landmarkModel } from '../src/visual/horizon/landmark.ts'
import { cloudVolume } from '../src/visual/horizon/noise.ts'
import { material } from '../src/visual/horizon/form.ts'
import { steady } from './helpers.ts'

function song(){
  const c=steady(96,51,3)
  const base=c.sections[0]
  c.sections=[
    {...base,start:0,end:10,label:'A'},
    {...base,start:10,end:20,label:'B',energy:.91,launch:true},
    {...base,start:20,end:40,label:'C',energy:.27,bass:.21},
    {...base,start:40,end:50,label:'B',energy:.86,launch:true},
    {...base,start:50,end:51,label:'D'}
  ]
  return c
}

test('Each coast has an indexed 3D landmark, attached lighting and a distinct sky',()=>{
  const base=worldFor(song()),ids=new Set<number>(),skies=new Set<string>()
  const features=new Set<string>()
  for(const coast of coasts){
    const w={...base,coast}
    const {featured}=journey(w)
    ids.add(featured.id)
    skies.add(featured.sky)
    const {stone,light}=landmarkModel(w)
    for(const g of [stone,light]){
      const n=g.getAttribute('position').count
      for(const field of Object.values(g.attributes)){
        assert.equal(field.count,n)
        assert.ok(field.array.every(Number.isFinite),coast)
      }
    }
    const p=stone.getAttribute('position'),m=stone.getAttribute('mark')
    const index=stone.getIndex()!
    assert.ok(index.count>9000&&index.count<=42000*3,coast)
    assert.ok(index.array.every(i=>i<p.count))
    const lights=light.getAttribute('position').count
    assert.ok(lights>0&&lights<460)
    const surfaces=new Set<number>()
    let high=0,near=-Infinity,far=Infinity
    for(let i=0;i<p.count;i++){
      if(m.getX(i)===material.RANGE)continue
      surfaces.add(m.getX(i))
      high=Math.max(high,p.getY(i))
      near=Math.max(near,p.getZ(i))
      far=Math.min(far,p.getZ(i))
    }
    features.add(Array.from(surfaces).sort().join(','))
    assert.ok(high>120&&high<325&&near-far>69,coast)
    stone.dispose()
    light.dispose()
  }
  assert.equal(ids.size,7)
  assert.equal(skies.size,7)
  assert.equal(features.size,7)
})

test('Refrains return to their bearing, with continuous movement and deterministic seeks',()=>{
  const c=song(),copy=structuredClone(c)
  const w=worldFor(c),j=journey(w)
  assert.equal(j,journey(w))
  assert.deepEqual(j,journey(worldFor({...copy,title:'Renamed',genre:'unrelated'} as typeof c)))
  assert.deepEqual(approach(j,10),approach(j,40))
  assert.notDeepEqual(approach(j,10),approach(j,20))
  const first=approach(j,23.21)
  for(const stop of j.stops){
    const x=approach(j,stop.time-.00001),y=approach(j,stop.time+.00001)
    for(const k of Object.keys(x) as (keyof typeof x)[])assert.ok(Math.abs(x[k]-y[k])<.000001,k)
  }
  for(let i=0;i<=c.duration*10;i++){
    const a=approach(j,i/10),b=approach(j,i/10,true)
    assert.ok(Math.abs(b.turn)<=Math.abs(a.turn))
    assert.ok(Math.abs(b.side)<=Math.abs(a.side))
    assert.ok(a.distance>=1&&a.distance<1.4)
    assert.ok(b.light===a.light&&b.tone===a.tone)
  }
  assert.deepEqual(approach(j,23.21),first)
  assert.deepEqual(c,copy)
})

test('Geometry repeats on replay and responds to the actual section profile at a fixed seed',()=>{
  const a=song(),b=structuredClone(a)
  b.contour.fill(.8,2000,4000)
  const first=worldFor(a),second=worldFor(b)
  assert.equal(first.seed,second.seed)
  const model=(w:typeof first)=>landmarkModel({...w,coast:'glacier'}).stone.getAttribute('position').array
  const mesh=model(first)
  assert.deepEqual(mesh,model(worldFor(structuredClone(a))))
  assert.notDeepEqual(mesh,model(second))
  assert.notDeepEqual(approach(journey(first),20),approach(journey(second),20))
})

test('Short phone framing preserves more HUD space and the cloud volume is shared',()=>{
  for(const [w,h] of [[320,568],[360,640],[390,844],[844,390],[900,340],[1280,720]]){
    const amount=headroom(w/h,h)
    assert.ok(amount>=.60&&amount<=1)
    assert.ok(amount<=headroom(w/h,h+30))
  }
  assert.equal(headroom(16/9,720),1)
  assert.ok(headroom(.5,640)<headroom(.5,843))
  assert.ok(Object.values(settings).every(p=>p.radius>0&&p.foothill>0))
  const cloud=cloudVolume()
  assert.equal(cloud,cloudVolume())
  assert.equal(cloud.image.data!.byteLength,64**3)
})
