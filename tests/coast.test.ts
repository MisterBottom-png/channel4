import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { rhythm, type Chart } from '../src/analysis.ts'
import { BANDS } from '../src/spectrum.ts'
import { Resonance, travelTime } from '../src/visual/resonance.ts'
import { relic, shoreIsland } from '../src/visual/landforms.ts'
import { steady } from './helpers.ts'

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

test('Petals and fabric have actual three-dimensional hinges on land and in flight',()=>{
  for(const type of ['garden','sails'] as const)for(const mesh of [shoreIsland(111,type,3,true),relic(924,type)]){
    const folds=mesh.getAttribute('fold'),p=mesh.getAttribute('position')
    assert.equal(folds.count,p.count)
    assert.ok(folds.array.some(x=>x!==0))
    for(let i=0;i<p.count;i++)if(p.getY(i)<.15&&mesh.getAttribute('materialId').getX(i)===0){
      assert.equal(Math.abs(folds.getX(i))+Math.abs(folds.getY(i))+Math.abs(folds.getZ(i)),0)
    }
  }
})

test('Only open craters and actual lava streams use the molten material',()=>{
  const has=(geo:ReturnType<typeof relic>,kind:number)=>geo.getAttribute('materialId').array.includes(kind)
  for(const geo of [relic(755,'caldera'),shoreIsland(916,'caldera',1,true)]){
    assert.ok(has(geo,15))
    assert.ok(has(geo,0))
    assert.equal(has(geo,11),false)
  }
  const vent=shoreIsland(872,'caldera',0,true)
  assert.ok(has(vent,11)&&has(vent,15))
})
