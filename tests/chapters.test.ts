import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {blocks,regularUnits,harmonyBlocks} from '../src/music/blocks.ts'
import {run} from '../src/music/pass.ts'
import {patternSteps} from '../src/music/pattern-change.ts'
import {gainSteps,reprises} from '../src/music/reprise-profile.ts'
import {analyze} from '../src/analysis.ts'
import {BANDS} from '../src/spectrum.ts'

function fixture(kind:'same'|'silent'|'level'|'different'|'tone'){
  const duration=42
  const energy=new Float32Array(duration*100).fill(kind==='silent'?0:.75)
  const chroma=new Float32Array(duration*25*12)
  const spectrum=new Float32Array(duration*25*BANDS.length)
  for(let f=0;f<duration*25;f++){
    const j=kind==='tone'?0:Math.floor(f/15)%10
    const middle=f>=300&&f<750
    const step=middle&&kind==='level'?.55:1
    chroma[f*12+j]=1
    spectrum[f*BANDS.length+j]=step
    if(kind==='different'&&middle)spectrum[(f+1)*BANDS.length-1]=1.7
  }
  return {duration,energy,chroma,spectrum}
}

test('A repeated pattern changing only gain cannot trigger the same transition as an entrance',()=>{
  const same=reprises(fixture('same'))
  const gain=reprises(fixture('level'))
  const shift=reprises(fixture('different'))
  const high=(x:Float32Array,t:number)=>Math.max(...x.slice(t*5-2,t*5+3))
  for(const time of [12,30]){
    assert.ok(high(same.steady,time)>.95)
    assert.ok(high(gain.level,time)>.8)
    assert.ok(high(shift.turn,time)>.60)
    assert.ok(high(shift.level,time)<.15)
    assert.equal(high(same.level,time),0)
  }
  const cue=new Float32Array(same.turn.length)
  cue[2]=1
  gainSteps(cue,gain)
  assert.ok(cue[12*5+3]>.55)
  assert.equal(cue[2],1)
  assert.equal(cue[24*5],0)
  for(const k of ['silent','tone'] as const){
    const p=reprises(fixture(k))
    assert.ok(!p.level.some(Boolean)&&!p.steady.some(Boolean)&&!p.turn.some(Boolean))
  }
})

test('Independent change of attack pattern, without assigning pulse rate or meter',()=>{
  const make=(q:number)=>Float32Array.from({length:2400},(_,i)=>(i<1200?i%50:(i-1200)%q)<3?.83:0)
  const fixed=run(patternSteps(make(50)))
  const changed=run(patternSteps(make(32)))
  assert.ok(Math.max(...fixed)<.10)
  assert.ok(Math.max(...changed.slice(56,65))>.63)
  assert.ok(Math.max(...changed.slice(0,37))<.1)
  assert.deepEqual(run(patternSteps(new Float32Array(23))),new Float32Array(2))
})

test('Local coherence maximization uses all admissible splits even on an irregular last window',()=>{
  const family=(i:number)=>i<6?1:i<15?2:3
  const model=blocks(20,(a,b)=>family(a)===family(b)?1:0)
  assert.deepEqual(model.segment(.5,2),[6,15])
  assert.deepEqual(blocks(3,()=>1).segment(0,2),[])
  const units=regularUnits(20.3)
  assert.equal(units.at(-1)?.end,20.3)
  const p=harmonyBlocks(new Float32Array(12*100),5,units)
  assert.equal(p.length,12*units.length)
  assert.ok(p.every(v=>v===0))
})

test('A short free recording keeps its rest, has no invented chapter or new launch',()=>{
  const chart=analyze(new Float32Array(12000*3),12000)
  const c=chart.listening.story.chapters
  assert.ok(c)
  assert.deepEqual(c.starts,[0])
  assert.equal(chart.sections.some(s=>s.launch),false)
  assert.equal(c.candidates.some(x=>x.accepted),false)
})
