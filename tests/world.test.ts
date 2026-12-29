import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import * as T from 'three'
import { scenerySeed } from '../src/music/identity.ts'
import { coasts,worldFor } from '../src/visual/world.ts'
import { coastBands,coastline } from '../src/visual/shore.ts'
import { mountainTile,shoreIsland,fallsIsland } from '../src/visual/landforms.ts'
import { impulseSequence,steady } from './helpers.ts'

test('A renamed or replayed recording draws the same world, while another performance changes it',()=>{
  const song=impulseSequence(117,24)
  const clean=structuredClone(song)
  const first=worldFor(song)
  assert.deepEqual(clean,song)
  assert.equal(first,worldFor(song))
  assert.deepEqual(first,worldFor({...clean,title:'Another file',index:41,genre:'unrelated'} as typeof song))
  const second=worldFor(impulseSequence(117,24,true))
  assert.notEqual(first.seed,second.seed)
  assert.notDeepEqual(first.ridge,second.ridge)
  assert.notDeepEqual(first.orbit,second.orbit)
})

test('Envelope, sound and section changes influence actual geometry and light independently of the seed',()=>{
  const a=steady(74,38,7)
  a.energy.fill(.17)
  a.onset.fill(.03)
  a.flux.fill(.04)
  a.sparkle.fill(.19)
  a.voicing.fill(.8)
  const b=steady(183,38,7)
  b.energy.fill(.89)
  b.roughness.fill(.71)
  b.centroid.fill(.78)
  b.sections=[{...b.sections[0],end:12},{...b.sections[0],start:12,label:'B',energy:.92,launch:true,novelty:.81}]
  b.contour.fill(.8,1200)
  const aw=worldFor(a),bw=worldFor(b)
  assert.equal(aw.seed,bw.seed)
  assert.notEqual(aw.coast,bw.coast)
  assert.ok(aw.ridge.rough<bw.ridge.rough)
  assert.equal(bw.passages.length,2)
  assert.equal(bw.passages[1].start,12)
  assert.ok(bw.passages[1].launch)
  assert.ok(bw.passages[1].bright>bw.passages[0].bright)
  assert.ok(bw.passages[1].level>bw.passages[0].level)
  assert.notDeepEqual(mountainTile(0,132,20,false,aw).getAttribute('position').array,
    mountainTile(0,132,20,false,bw).getAttribute('position').array)
})

test('Both horizons meet their adjacent tiles and the wrap seam at every depth',()=>{
  const w=worldFor(steady(139))
  for(const far of [false,true]){
    const count=far?19:20,nx=far?99:102,nz=far?13:18
    const width=coastBands[far?2:1].span/count
    const data=(tile:number)=>mountainTile(tile,width,count,far,w).getAttribute('position')
    const first=data(0)
    let left=first
    for(let i=1;i<=count;i++){
      const right=i===count?first:data(i)
      for(let k=0;k<nz;k++){
        const end=(k+1)*nx*6,begin=k*nx*6
        for(const [a,b] of [[end-1,begin],[end-2,begin+1]]){
          assert.ok(Math.abs(left.getX(a)-right.getX(b)-width)<.0001)
          assert.ok(Math.abs(left.getY(a)-right.getY(b))<.0001)
          assert.ok(Math.abs(left.getZ(a)-right.getZ(b))<.0001)
        }
      }
      left=right
    }
  }
})

test('All seven coasts have distinct 3D terrain with real shore spray at the waterline',()=>{
  const shape=new Set<string>()
  const land=coasts.map((coast,i)=>{
    const island=shoreIsland(233,coast,0,true)
    const pos=island.getAttribute('position')
    shape.add(pos.count+'-'+new Set(island.getAttribute('materialId').array).size)
    assert.deepEqual(pos.array,shoreIsland(233,coast,0,true).getAttribute('position').array)
    assert.notDeepEqual(pos.array,shoreIsland(575,coast,0,true).getAttribute('position').array)
    const form={height:13,breadth:3.1,mouths:2,peaks:[.1,.4,.7,.25,.3,.85,.23,.7,.9],side:1}
    const falls=fallsIsland(579,coast,form)
    const flows=falls.getAttribute('materialId').array
    assert.ok(flows.includes(16)&&falls.userData.outlets.length>0)
    for(const g of [island,falls]){
      const ps=g.getAttribute('position')
      assert.ok(ps.count>90&&ps.array.every(Number.isFinite))
      g.computeBoundingBox()
      const box=g.boundingBox!
      assert.ok(box.getSize(new T.Vector3()).toArray().every(n=>n>1))
    }
    const mesh=new T.Mesh(island)
    mesh.position.set(45+i*66,0,-52)
    return {mesh,span:coastBands[0].span,air:false}
  })
  assert.equal(shape.size,coasts.length)
  const shore=coastline(land)
  for(const {mesh} of land){
    const hits=shore.jets.filter(j=>Math.hypot(j.x-mesh.position.x,j.z-mesh.position.z)<18)
    assert.ok(hits.length>0)
    for(const j of hits)assert.ok(j.exposure>0&&Math.hypot(j.nx,j.nz)>.98)
  }
  shore.texture.dispose()
})

test('The orbit and island seeds survive different decoder rounding and MP3 tags',()=>{
  const body=Uint8Array.from({length:131072},(_,i)=>i*13)
  const tag=new Uint8Array([73,68,51,3,0,0,0,0,0,4,43,22,17,99])
  const tail=new Uint8Array(128)
  tail.set([84,65,71])
  const seed=scenerySeed(body)
  assert.equal(scenerySeed(new Uint8Array([...tag,...body,...tail])),seed)
  const a=steady(117)
  const b={...structuredClone(a),seed:a.seed+7}
  a.scenerySeed=b.scenerySeed=seed
  b.energy[24]+=.00003
  const w1=worldFor(a),w2=worldFor(b)
  assert.equal(w1.seed,w2.seed)
  assert.deepEqual(w1.orbit,w2.orbit)
  body.fill(17,22220,70001)
  assert.notEqual(scenerySeed(body),seed)
})
