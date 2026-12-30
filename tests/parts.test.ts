import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mono12k} from '../src/music/input.ts'
import {collectInput} from '../src/music/tiles.ts'
import {features} from '../src/music/features.ts'
import {peakBank} from '../src/music/peaks.ts'
import {extend,voices} from '../src/music/voices.ts'

test('Original FIR timing through every tile width, changing stereo and a partial final block',()=>{
  const n=48000*3+13
  const l=Float32Array.from({length:n},(_,i)=>.3*Math.sin(i*.1077))
  const r=l.map((v,i)=>i<48000?v:i<96000?-v:i<132000?0:v*.67)
  const {guide,pcm,air}=collectInput(l,r,true,3)
  assert.ok(guide&&pcm.length===Math.floor(n/4))
  assert.deepEqual(pcm,mono12k(guide))
  for(const rows of [1,2,7,18]){
    const compact=collectInput(l,r,false,rows)
    assert.deepEqual(compact.pcm,pcm)
    assert.deepEqual(compact.air,air)
  }
  assert.equal(air.width.length,Math.ceil(n/240))
  assert.ok(air.width[100]===0&&air.width[300]>.99&&air.width[502]>.49)
  assert.equal(guide[65000],l[65000])
  assert.equal(guide[110000],l[110000])
  const z=new Float32Array(n)
  assert.deepEqual(collectInput(l,z,false).pcm,mono12k(l))
  assert.deepEqual(collectInput(z,l,false).pcm,mono12k(l))
})
test('Sparse opposite polarity transients survive between correlation samples and on seams',()=>{
  const x=new Float32Array(240001)
  for(const k of [97,12231,39582,72000,90001,120003,159997,172103,179999,180002,230004])x[k]=.8
  const out=collectInput(x,x.map(a=>-a),true,1)
  assert.deepEqual(out.guide,x)
  assert.deepEqual(out.pcm,mono12k(x))
})
test('The high band measures simultaneous attacks above the decimator cutoff',()=>{
  const a=Float32Array.from({length:48000},(_,i)=>.26*Math.sin(.01255*i))
  const b=a.map((x,i)=>x+(i>=24000&&i<25920?.08*Math.sin(1.7*i):0))
  const {air}=collectInput(b)
  assert.ok(air.edge[102]>.012&&air.edge[83]<.0001)
  assert.ok(air.edge.findIndex(x=>x>.001)===100)
})
test('A4. Track the moving line beside a stationary tone, with independent bass and competing pitches',()=>{
  for(const amp of [0,.15,.25,.35,.45,.6]){
    const x=Float32Array.from({length:12000*12},(_,i)=>{
      const t=i/12000
      return .25*Math.sin(2*Math.PI*(300*t+10*t*t))+amp*Math.sin(2*Math.PI*180*t)
    })
    const bank=peakBank(x.length/480,12000)
    features(x,12000,bank)
    const {lead,rival,bass}=voices(bank.finish())
    const values=extend(lead.pitch,1200,true),d=extend(lead.direction,1200)
    const note=(f:number)=>69+12*Math.log2(f/440)
    let match=0,up=0,doubled=0
    for(let i=100;i<1100;i++){
      if(Math.abs(values[i]-note(300+20*i/100))<=.5)match++
      if(d[i]>.02)up++
      if(Math.abs(rival.pitch[i>>2]-note(180))<.5&&Math.abs(bass.pitch[i>>2]-note(180))<.5)doubled++
    }
    assert.ok(match>970&&up>940)
    if(amp)assert.ok(doubled>920)
  }
})
