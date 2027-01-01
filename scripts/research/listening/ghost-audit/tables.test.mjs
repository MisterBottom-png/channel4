/** Public verification needs neither audio nor the private development cache. */
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync as file} from 'node:fs'
import {sum,pct,delta} from './measure.mjs'
const csv=name=>{
 const [header,...data]=file(new URL('../../../../reports/listening-3.4/ghost-audit/'+name+'.csv',import.meta.url),'utf8').trim().split('\n')
 const names=header.split(',')
 return data.map(line=>{
  const cells=line.split(',')
  assert.equal(names.length,cells.length)
  return Object.fromEntries(names.map((s,i)=>[s,cells[i]]))
 })
}
const notes=csv('notes')
const id=r=>[r.panel,r.slice,r.ms].join('/')
const groups=Object.groupBy(notes,id)
const arms=['live','t6','t7','strict','whole','snare']
test('every published recall slice follows the per-note ledger',()=>{
 assert.equal(notes.length,2*(684+2*707+193+272+268))
 assert.equal(new Set(notes.map(r=>[id(r),r.clip_1based,r.snare_1based].join('/'))).size,notes.length)
 for(const q of csv('recall')){
  const rows=groups[id(q)].filter(r=>q.condition==='all'||r.condition===q.condition)
  const n=rows.length,m=sum(rows,r=>+r[q.arm]),b=sum(rows,r=>+r[q.arm+'_absent_near'])
  const clean=sum(rows,r=>+r[q.arm]*(1-r[q.arm+'_absent_near']))
  assert.deepEqual([n,m,pct(m,n),b,m-clean,clean,pct(clean,n)],
   [q.quiet_n,q.found,q.recall_pct,q.absent_near,q.found_also_in_absence,q.found_without_absent_call,q.removal_recall_pct].map(Number))
  assert(+q.also_exclude_regular_calls<=clean)
 }
})
test('paired gains and losses and sampled intervals reproduce by background',()=>{
 const size={'stress-dev':2,'wire-dev':3,'contrast-dev':2,'add-dev':8,'kit-dev':8}
 for(const q of csv('paired')){
  const rows=groups[id(q)].map(r=>{
   const t={group:Math.floor((+r.clip_1based-1)/size[r.panel])}
   for(const a of arms)t[a]={hit:+r[a],clean:+r[a]*(1-r[a+'_absent_near'])}
   return t
  })
  assert.deepEqual(delta(rows,q.arm,q.baseline,q.metric),Object.values(q).slice(6).map(Number))
 }
})
test('all 684 classifications agree with the unmodified Snares path at both tolerances',()=>{
 const ref=csv('trace')
 for(const q of csv('sensitivity').filter(v=>v.name==='snare')){
  const t=ref.filter(r=>r.window_ms===q.ms)
  const n=groups['stress-dev/weak/'+q.ms]
  assert.equal(t.length,684)
  for(const [i,r] of t.entries()){
   assert.equal(r.clip_1based,n[i].clip_1based)
   assert.equal(r.snare_1based,n[i].snare_1based)
   assert.equal(+(r.stage==='matched'),+n[i].snare)
  }
  for(const stage of ['matched','missing','below','suppressed','competed'])assert.equal(t.filter(r=>r.stage===stage).length,+q[stage])
 }
})
