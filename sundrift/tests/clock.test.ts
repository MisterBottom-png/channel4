import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { features } from '../src/music/features.ts'
import { choosePulse, decodeEvidence, subdivision } from '../src/music/tracker.ts'
import { levelChanges } from '../src/music/level.ts'
import { preflight } from '../src/prepare.ts'
import { impulseSequence } from './helpers.ts'
import type { Pulse } from '../src/music/pulse.ts'

// Integer times at the model's 50 Hz resolution. The generated clocks
// are independent of any recording, external model or annotation set.
const whole=Array.from({length:90},(_,i)=>6+30*i)
const nested=whole.flatMap(t=>t>=606&&t<1806?[t,t+15]:[t])
const thin=whole.filter((t,i)=>t<606||t>=1806||!(i%2))
const seconds=54
function lane(times:number[],q=.76):Pulse{
  const tempo=times.map((t,i)=>({time:t/50,bpm:3000/((times[i+1]??(t+30))-t),confidence:q}))
  const beats=Float32Array.from([...times,times.at(-1)!+30],t=>t/50)
  return {beats,tempo,pulseConfidence:q,bpm:tempo.map(x=>x.bpm).sort((a,b)=>a-b)[times.length>>1]}
}
function predicted(times:number[],q=6){
  const beat=new Float32Array(seconds*50).fill(-11),bar=beat.slice()
  times.forEach((v,i)=>{beat[v]=q;if(i%5===0)bar[v]=q})
  return {beat,bar}
}
const blank=features(new Float32Array(seconds*12000),12000)
function estimate(a:number[],b:number[],events=whole,confidence=.73,logit=6){
  const onset=blank.onset.slice()
  for(const t of events)onset[t*2]=1
  const p=lane(a,confidence),e=predicted(b,logit)
  const r=choosePulse({...blank,onset},p,e)
  const times=r.pulse.tempo.map(x=>Math.round(x.time*50))
  return {r,times,e}
}

test('Two level edges need independent, continuous contrary evidence',()=>{
  let result=estimate(nested,whole,nested)
  assert.deepEqual(result.times,whole)
  assert.ok(result.r.decisions.some(d=>d.reason==='faster notes'))
  result=estimate(nested,nested,nested)
  assert.deepEqual(result.times,nested,'both clocks heard an actual tempo change')
  assert.equal(levelChanges(result.times).length,2)
  assert.deepEqual(estimate(nested,whole,nested,.54,.15).times,nested,'diffuse model')
  const single=nested.filter(t=>t<1806).concat(whole.filter(t=>t>=1806).flatMap(t=>[t,t+15]))
  assert.deepEqual(estimate(single,single,single).times,single,'confirmed single speed change')
})
test('Restore a missing level only if there are onsets in the gaps',()=>{
  const yes=estimate(thin,whole)
  assert.deepEqual(yes.times,whole)
  assert.ok(yes.r.decisions.some(d=>d.reason==='missed pulse'))
  assert.deepEqual(estimate(thin,whole,thin).times,thin)
})
test('Withhold displaced neural timing and bar votes during a phase slip',()=>{
  const shifted=whole.map((t,i)=>i>=23&&i<56?t+15:t)
  const {r,times,e}=estimate(whole,shifted,whole,.25)
  assert.deepEqual(times,whole)
  assert.notEqual(r.path,'neural')
  const slip=r.decisions.find(x=>x.reason==='offbeat')!
  assert.ok(slip.start<15&&slip.end>32)
  assert.ok(e.bar[shifted[30]]>0&&r.meterEvidence!.bar[shifted[30]]<0)
  assert.ok(r.meterEvidence!.bar[shifted[65]]>0)
})

test('Extra neural correction needs stable phase and matching neighbours',()=>{
  const delta=2 // two frames, 40 ms
  const late=whole.map(t=>t+delta)
  const interrupted=late.map((t,i)=>i===38?t+7:t)
  const slip=late.map((t,i)=>i>=51&&i<61?t+13:t)
  const steady=estimate(whole,late,whole,.57).r
  const local=estimate(whole,interrupted,whole,.57).r
  const contested=estimate(whole,slip,whole,.57).r
  const shift=(r:typeof steady,i:number)=>
    (r.pulse.tempo[i].time-whole[i]/50)/(r.quality*delta/50)
  assert.ok(contested.decisions.some(d=>d.reason==='offbeat'))
  assert.ok(shift(steady,37)>shift(local,37)+.07)
  assert.ok(shift(steady,37)>shift(contested,37)+.07)
  assert.ok(Math.abs(shift(steady,34)-shift(local,34))<.001)
  assert.equal(shift(contested,55),0)
})
test('An unstable guide cannot take over a weak but steady acoustic clock',()=>{
  const unstable=estimate(whole,nested,whole,.15)
  assert.deepEqual(unstable.times,whole)
  assert.ok(unstable.r.decisions.some(x=>x.reason==='unstable guide'))
  const late=whole.map(x=>x+5)
  assert.deepEqual(estimate(late,whole,whole,.15).times,whole,'well supported steady guide')
})
test('An extra fine tick can change numbering. A guide jumping by half a beat cannot',()=>{
  const a=whole.flatMap(t=>[t,t+15])
  a.splice(87,1)
  const e=predicted(whole),g=decodeEvidence(e)
  assert.equal(subdivision(lane(a),g,e),2)
  const fixed=whole.flatMap(t=>[t,t+15])
  const shifted=predicted(whole.map((t,i)=>i>=45?t-15:t))
  assert.equal(subdivision(lane(fixed),decodeEvidence(shifted),shifted),1)
})
test('Slow pulses below the former search floor can carry quiet subdivisions',()=>{
  for(const bpm of [30,36,45,52])for(const extra of [true,false]){
    const c=impulseSequence(bpm,45,extra)
    assert.ok(Math.abs(c.bpm-bpm)<.7,`${bpm} → ${c.bpm} (layer ${extra})`)
    assert.equal(preflight(c).plan!.checked!.misses,0)
  }
})

test('A changing guide can identify paired attacks without dictating their speed',()=>{
  const fine=whole.flatMap(t=>[t,t+15])
  // A confident guide briefly doubles. There is no change in rhythmic
  // level in the acoustic evidence and no reason to follow the burst.
  for(const start of [10,43,65]){
    const guide=whole.flatMap((t,i)=>i>=start&&i<start+9?[t,t+15]:[t])
    const {r,times}=estimate(fine,guide,fine)
    assert.equal(r.path,'fusion')
    assert.ok(r.decisions.some(d=>d.reason==='acoustic pairs'))
    assert.deepEqual(times,whole)
    assert.equal(levelChanges(times).length,0)
    assert.ok(times.every(t=>fine.includes(t)))
  }
  const tooBrief=whole.flatMap((t,i)=>i<20||i>=60?[t,t+15]:[t])
  const keep=estimate(fine,tooBrief,fine)
  assert.deepEqual(keep.times,fine)
  const weak=estimate(fine,whole.flatMap((t,i)=>i>30&&i<40?[t,t+15]:[t]),fine,.68,-.1)
  assert.deepEqual(weak.times,fine)
})

test('A weak wandering reference still constrains isolated tempo excursions',()=>{
  const moving=whole.map((t,i)=>t-Math.min(i,22)*4)
  const extra=moving.flatMap((t,i)=>i>=40&&i<56?[t,t+15]:[t])
  const gaps=moving.filter((t,i)=>i<40||i>56||i%2===0)
  for(const guide of [extra,gaps]){
    const {r,times}=estimate(moving,guide,moving,.145)
    assert.ok(r.decisions.some(d=>d.reason==='weak acoustic grid'))
    assert.equal(r.path,'fusion')
    assert.deepEqual(times,moving)
  }
  // With the same times and no inner attack there is nothing to restore.
  const rests=estimate(moving,gaps,gaps,.145)
  assert.deepEqual(rests.times,gaps)
})

test('Actual accented attacks survive a weak clock disagreement',()=>{
  const moving=whole.map((t,i)=>t-Math.min(i,22)*4)
  const change=moving.flatMap((t,i)=>i>=40&&i<56?[t,t+15]:[t])
  const marked=estimate(moving,change,change,.145)
  assert.ok(marked.r.decisions.some(d=>d.reason==='weak acoustic grid'))
  assert.deepEqual(marked.times,change)
  assert.ok(levelChanges(marked.times).length<=levelChanges(change).length)
})

test('Broad agreement can support heard notes through a long loss of alternate guide ticks',()=>{
  const moving=whole.map((t,i)=>t-Math.min(i,22)*4)
  const guide=moving.filter((t,i)=>i<56||i%2===1)
  const audible=estimate(moving,guide,moving,.145)
  const quiet=estimate(moving,guide,guide,.145)
  assert.ok(audible.r.agreement>.75)
  assert.ok(audible.r.decisions.some(d=>d.reason==='weak acoustic grid'))
  assert.deepEqual(audible.times,moving)
  assert.deepEqual(quiet.times,guide)
})
