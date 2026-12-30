/** Validate the scorer before comparing releases. */
import {strict as assert} from 'node:assert'
import {pair as original} from '../../score.mjs'
import {pair,compare,continuity,localErrors,completeBars,boundaries,labelAgreement,motifPairs,planVariety,json} from './metrics.mjs'
const grid=Array.from({length:80},(_,i)=>.3+i*.5)
const beats=grid,db=grid.filter((_,i)=>!(i%4))
const shifts=[0,-.015,.015,-.03,.03,-.06,.06,-.12,.12]
const changes={half:grid.filter((_,i)=>!(i%2)),double:grid.flatMap(x=>[x,x+.25]).slice(0,-1),
 reverse:grid.map(x=>x+.25),dupes:grid.flatMap((x,i)=>i%5?[x]:[x,x+.033]),
 missing:grid.filter((x,i)=>i%6),switch:grid.filter((x,i)=>i<20||i>=60||i%2),...Object.fromEntries(shifts.map(x=>[x,grid.map(t=>t+x)]))}
const score=pred=>({standard:compare(grid,pred),strict:compare(grid,pred,.03),...continuity(grid,pred),...localErrors(grid,pred)})
const rows=Object.fromEntries(Object.entries(changes).map(([k,x])=>[k,score(x)]))
assert.equal(rows.half.AMLt,1);assert.equal(rows.double.AMLt,1)
assert.ok(rows.half.CMLc<.01&&rows.double.CMLc<.01)
assert.ok(rows.switch.switches===2&&rows.switch.wrongRate>17)
assert.ok(rows.reverse.wrongPhase>38)
assert.equal(rows.dupes.standard.extra,16)
assert.equal(rows.missing.standard.missed,14)
for(const x of shifts){
 const {standard,strict}=rows[x]
 assert.equal(standard.f1,Number(Math.abs(x)<=.07))
 assert.equal(strict.f1,Number(Math.abs(x)<=.03))
 if(standard.hits)assert.ok(Math.abs(standard.medianMs-1000*x)<.00001)
}
const full=completeBars(beats,db,beats,db),broken=completeBars(beats,db,changes.half,db)
assert.equal(full.complete,19);assert.equal(broken.complete,0);assert.equal(broken.anchors,19)
const roles=['i','a','b','a','b','c','o']
const swapped=labelAgreement(roles,['i','b','a','b','a','c','o'])
const merged=motifPairs(roles,['i','a','a','a','a','a','o'])
assert.ok(swapped.accuracy===3/7&&swapped.macro===3/5&&merged.precision===2/10)
assert.equal(motifPairs(roles,['i','b','a','b','a','c','o']).f1,1)
const monotone=planVariety([0,3,6,9,12,15]),varied=planVariety([0,2.4,6,9.2,12.7,15])
assert.ok(monotone.nearRepeats>varied.nearRepeats&&monotone.intervalCv===0)
const edges=boundaries([0,2,11,26,30],[0,2,12.1,26,30],30,5)
assert.equal(edges.strict.f1,0);assert.equal(edges.broad.f1,1)
let seed=149
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const trials=200
for(let n=0;n<trials;n++){
 const a=Array.from({length:n%27},()=>random()).sort(),b=Array.from({length:(3*n)%50},()=>random()).sort()
 for(const dt of [.02,.07,.5]){
  const x=pair(a,b,dt),y=original(a,b,dt)
  assert.equal(x.matches.length,y.matches.length)
  const cost=r=>r.matches.reduce((s,z)=>s+Math.abs(z.error),0)
  assert.ok(Math.abs(cost(x)-cost(y))<1e-8)
 }
}
if(process.argv.includes('--check'))console.log(json({grid,changes,rows}))
else console.log(json({schema:1,shifts,rows,full,broken,swapped,merged,monotone,varied,edges,matchingTrials:trials*3},2))
