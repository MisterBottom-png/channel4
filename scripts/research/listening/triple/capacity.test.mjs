import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {capacity,maximum,addStats,newStats,verify,separation,triples} from './capacity.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {pack} from '../percussion/forecast.mjs'
import {pair} from '../metrics.mjs'

test('all three event types can survive at a single tied peak',()=>{
  const v=new Float32Array(361).fill(.25)
  const times=[.45,.46,.47]
  const calls=classify(times.map(t=>({frame:Math.round(t*200),values:v})),1,()=>[.83,.83,.83],[.4,.4,.4])
  assert.deepEqual(pack(calls),[[0,.45],[1,.45],[2,.45]])
  const s=newStats()
  addStats(s,{truth:[[0,.455],[1,.46],[2,.46]]},times,new Float64Array(9).fill(.83),[.4,.4,.4],pack(calls),.025)
  verify(s)
  assert.equal(s.triple.matched,1)
  assert.equal(s.triple.shared,1)
  assert.equal(s.triple.spacedCommon,1)
  assert.equal(s.triple.above,1)
})
test('causal replacement, contention and a genuine new error',()=>{
  const a=newStats()
  addStats(a,{truth:[[0,.255],[0,.275],[1,.45]]},[.23,.27,.39,.45,.52],
     [.8,0,0,.91,0,0,0,.76,0,0,.62,0,0,.06,.71],[.5,.5,.5],
     [[0,.27],[1,.39],[1,.45],[2,.52]],.05,[[1,.37],[0,.385],[0,.255],[1,.45]])
  assert.equal(a.path[0][5],1);assert.equal(a.changes[2].new,1)
  assert.equal(a.changes[0].removed,1);assert.equal(a.changes[1].retained,1)
  assert.equal(a.qualified[0],1)
})
test('spacing bound equals exhaustive subset search at both tolerances',()=>{
 let state=8597
 const f=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%1000}
 for(let i=0;i<120;i++){
    const times=Array.from({length:1+f()%6},()=>f()*.00032).sort((a,b)=>a-b)
    const frames=[...new Set(Array.from({length:2+f()%6},()=>f()%65))].sort((a,b)=>a-b).map(k=>k/200)
    for(const d of [.025,.05])for(const s of separation){
       let best=0
       for(let mask=0;mask<2**frames.length;mask++){
          const choice=frames.filter((_,k)=>mask&(1<<k))
          if(choice.some((t,k)=>k&&t-choice[k-1]<s))continue
          best=Math.max(best,pair(times,choice,d).matches.length)
       }
       assert.equal(maximum(times,frames,d,s),best)
    }
 }
 assert.equal(capacity([[0,1],[.3,.32],[.36,.41]],[.05,.34,.395],.07),2)
})
test('three drum trials and nearly simultaneous groups are distinct',()=>{
 assert.deepEqual(triples([[.4,.6],[.455,.602],[.45,.607]]),[[1,1,1]])
 assert.deepEqual(triples([[],[.42],[.4,.41]]),[])
})
