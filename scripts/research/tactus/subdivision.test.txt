import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { decodeEvidence,subdivision } from '../src/music/tracker.ts'
import { type Pulse } from '../src/music/pulse.ts'

/** Numerical pulses only. No song or annotation input. */
function make(n=2,slow=30,group=3,accelerate=false){
  const step=Math.round(slow/n)
  const ticks:number[]=[]
  const hits:number[]=[]
  let t=7
  for(let i=0;i<60*n;i++){
    ticks.push(t)
    if(i%n===1%n)hits.push(t)
    t+=step+(accelerate?2-Math.floor(5*i/60/n):0)
  }
  const beat=new Float32Array(t).fill(-11),bar=beat.slice()
  hits.forEach((v,i)=>{beat[v]=7;if(i%group===0)bar[v]=7})
  const grid=Float32Array.from([...ticks,t],x=>x/50)
  const pulse:Pulse={bpm:60*50/step,pulseConfidence:.8,beats:grid,
    tempo:ticks.map((_,i)=>({time:grid[i],bpm:60/(grid[i+1]-grid[i]),confidence:.85}))}
  const signal={beat,bar}
  return {signal,pulse,ticks,hits}
}

test('Persistent subdivisions in duple, triple and asymmetric bars with a pickup',()=>{
  for(const [n,interval] of [[2,30],[3,45],[4,56]]){
    for(const group of [2,3,5,7]){
      const {signal,pulse}=make(n,interval,group)
      assert.equal(subdivision(pulse,decodeEvidence(signal),signal),n)
    }
  }
})

test('Intervals can accelerate without changing the level',()=>{
  const {signal,pulse}=make(2,34,5,true)
  assert.equal(subdivision(pulse,decodeEvidence(signal),signal),2)
})

test('Incomplete, weak or displaced guidance leaves the original grid intact',()=>{
  for(let kind=0;kind<5;kind++){
    const {signal,pulse,ticks,hits}=make()
    if(kind===0)signal.bar.fill(-9)
    if(kind===1)signal.beat.fill(-9,hits[28])
    if(kind===2)ticks.forEach(i=>{if(signal.beat[i]<0)signal.beat[i]=-.1})
    if(kind===3){
      // A late phase switch by one subdivision puts half the bars on
      // the opposite residue class of the faster clock.
      for(const row of [signal.beat,signal.bar]){
        const end=row.slice(hits[30])
        row.fill(-11,hits[30]-15)
        row.set(end,hits[30]-15)
      }
    }
    if(kind===4)signal.beat.forEach((_,i)=>{if(signal.beat[i]>0)signal.beat[i]=.1})
    assert.equal(subdivision(pulse,decodeEvidence(signal),signal),1,'case '+kind)
  }
})
test('An ordinary unison lane is not halved',()=>{
  const {signal,pulse}=make(1,20,7)
  assert.equal(subdivision(pulse,decodeEvidence(signal),signal),1)
})
