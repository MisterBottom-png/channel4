import {unseal,sha} from './inputs.mjs'
import {control} from './controls.mjs'
import {pair,pool,report,localErrors,completeBars,json,continuity} from './metrics.mjs'
import {strict as assert} from 'node:assert'
const run=unseal(process.argv[2])
const scores=[]
const rows=run.rows.map(r=>{
  const {x,ref}=control(r.seed,r.kind)
  assert.equal(sha(x),r.sha256)
  const {beats,bars,frees,rests,duration}=ref
  const grid=pair(beats,r.beats,.07),heard=pair(beats,r.audible,.07),db=pair(bars,r.bars,.07),tight=pair(beats,r.audible,.03)
  const locked=r.modes.filter(s=>s.mode==='beat')
  const gaps=rests.map(([a,b])=>{
    const absent=r.modes.find(s=>s.mode==='free'&&s.start<(a+b)/2&&s.end>(a+b)/2)
    const next=locked.find(s=>s.end>b)
    const first=beats.find(t=>t>=b)
    return {start:a,end:b,loss:absent?Math.max(0,absent.start-a):null,recovery:next&&first?Math.max(0,next.start-first):null}
  })
  const lockedIn=([a,b])=>locked.reduce((s,p)=>s+Math.max(0,Math.min(p.end,b)-Math.max(p.start,a)),0)
  const falseLock=frees.reduce((s,r)=>s+lockedIn(r),0)
  const expected=frees.reduce((s,[a,b])=>s+b-a,0)
  const contains=t=>frees.some(([a,b])=>t>=a&&t<b)
  const phantom=r.markers.filter(([t,x])=>contains(t)&&['beat','bar','lift'].includes(x))
  const lost=beats.filter(t=>r.modes.some(s=>s.mode==='free'&&t>=s.start&&t<s.end)).length
  const taps=r.boost.filter(([t])=>contains(t)),penalties=taps.filter(([,v])=>v==='offbeat').length
  const metrics={grid,heard,db,tight}
  scores.push({group:ref.negative?'negative':rests.length?'rest':'rhythmic',...metrics})
  return {seed:r.seed,kind:r.kind,signature:r.signature,groups:r.groups,bpm:r.bpm,
    ...Object.fromEntries(Object.entries(metrics).map(([k,p])=>[k,report(p)])),...continuity(beats,r.audible),...localErrors(beats,r.audible),
    ...completeBars(beats,bars,r.audible,r.bars),locked:lockedIn([0,duration]),lost,falseLock,expected,phantom:phantom.length,
    taps:taps.length,penalties,downbeatsInFree:r.bars.filter(contains).length,gaps,attempts:r.attempts,misses:r.misses,maxError:r.maxError,fallback:r.fallback}
})
const groups={}
for(const g of ['negative','rest','rhythmic']){
  const items=scores.filter(r=>r.group===g)
  groups[g]=Object.fromEntries(['grid','heard','db','tight'].map(k=>[k,report(pool(items.map(s=>s[k])))]))
}
console.log(json({split:run.split,neural:run.neural,groups,rows},2))
