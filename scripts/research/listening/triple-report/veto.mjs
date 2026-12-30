/** Regression reporting only. No identifying recording names, audio,
 * times of detections or tuning choices come out of this check. */
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {frozen,lock,out,hash,labels,flat,windows,pct,num,plus,sum,csv,zip,rows} from './tables.mjs'
const v=frozen('veto-score')
const id=r=>({net:'P',quartet:'Q',schubert:'PS'})[r.mode]+String(r.i+1).padStart(2,'0')
const names={net:'Piano',quartet:'Quartets',schubert:'Piano and strings',all:'All recordings'}
const old=Object.fromEntries(readFileSync(join(out,'ghost-veto.csv'),'utf-8').trim().split(/\r?\n/).slice(1).map(t=>{
  const [k,...nums]=t.split(',')
  return [k,nums.map(Number)]
}))
const summary=[],errors=[],calls=[],worse=[],moved=[],tied=[]
const sheet=[['id','type','seconds','minutes','candidates','original','previous','frozen','export','net_change','frozen_fp_per_min','export_fp_per_min',
 ...labels.flatMap(k=>['base','test','delta'].map(t=>k.toLowerCase()+'_'+t)),...windows.flatMap(d=>['new','removed','retained'].map(t=>t+'_'+d))]]
const checks=[['id','type','window_ms','class','frozen','export','change','retained','new','removed']]
const rowsBy=[['category','window_ms','class','n','seconds','minutes','frozen','export','delta','reduction_pct','frozen_fp_per_min','export_fp_per_min','retained','new','removed','worse','better','same_count']]
const f=(hits,sec)=>num(60*hits/sec,4)
for(const r of v.rows){
 const key=id(r),p=old[key]
 assert(p)
 assert.equal(p[12],r.base)
 assert(Math.abs(p[0]-r.seconds)<.00001)
 const before=r.by[50],delta=r.test-r.base
 assert.deepEqual(p.slice(9,12),before.map(x=>x.base))
 const q=before.map(o=>o.test-o.base)
 const added=sum(before,x=>x.new),removed=sum(before,x=>x.removed)
 assert.equal(delta,added-removed)
 assert.equal(sum(q),delta)
 const seconds=num(r.seconds,5)
 sheet.push([key,names[r.mode],seconds,num(r.seconds/60,4),r.n,p[4],p[8],r.base,r.test,delta,f(r.base,r.seconds),f(r.test,r.seconds),
    ...before.flatMap(x=>[x.base,x.test,x.test-x.base]),...windows.flatMap(d=>['new','removed','retained'].map(t=>sum(r.by[d],x=>x[t])))])
 for(const w of windows)for(const [k,t] of r.by[w].entries()){
   const {base,test,retained}=t
   assert.equal(base,retained+t.removed);assert.equal(test,retained+t.new)
   checks.push([key,names[r.mode],w,labels[k],base,test,test-base,retained,t.new,t.removed])
 }
 if(added||removed){
    const row=[key,names[r.mode],r.base,r.test,plus(delta),...q.map(plus),added,removed]
    moved.push(row)
    if(delta>0)worse.push(row)
    if(delta===0)tied.push(row)
 }
}
for(const [key,g] of Object.entries(v.groups)){
 const pool=v.rows.filter(r=>key==='all'||r.mode===key)
 assert.equal(pool.length,g.n)
 const b=pool.filter(x=>x.test<x.base).length,r=pool.filter(x=>x.test>x.base).length
 const rate=(c)=>num(60*c/g.seconds,4)
 assert.equal(r,g.increases.length)
 assert.equal(b,g.decreases)
 summary.push([names[key],g.n,num(g.seconds/60,2),g.base,g.test,plus(g.test-g.base),rate(g.base),rate(g.test),g.limit??'—',g.limit===null?'Tracked':g.pass?'Pass':'Fail'])
 errors.push([names[key],b,g.n-b-r,r,pct(r/g.n),sum(g.changes[50],a=>a.new),sum(g.changes[50],a=>a.removed),sum(g.changes[50],a=>a.retained)])
 for(const dur of windows)for(const k of [...flat,3]){
    const get=(x,j)=>k===3?sum(x.by[dur],v=>v[j]):x.by[dur][k][j]
    const [base,test,retained,added,removed]=['base','test','retained','new','removed'].map(j=>sum(pool,v=>get(v,j)))
    const off=pool.map(x=>get(x,'test')-get(x,'base'))
    const nW=off.filter(t=>t>0).length,nB=off.filter(t=>t<0).length
    rowsBy.push([names[key],dur,labels[k]??'All',g.n,num(g.seconds,5),num(g.seconds/60),base,test,test-base,pct((base-test)/base),rate(base),rate(test),retained,added,removed,nW,nB,g.n-nW-nB])
    if(k!==3&&dur===50)calls.push([names[key],labels[k],base,test,plus(test-base),retained,added,removed,nW])
 }
}
assert.equal(v.rows.length,75)
assert.equal(Object.keys(old).length,75)
csv('veto-per-recording',sheet)
csv('veto-changes',checks)
csv('veto-totals',rowsBy)
const all=v.groups.all,improved=v.rows.filter(r=>r.base>r.test).length
const report=rows()
report.text('# Drumless recording checks')
report.text('The 75 recordings were used only to check for regressions after freezing the model. Every drum call counts as a false alarm. Stable anonymous IDs match the [previous study](../ghost-veto.csv). The three caps are historical maximum counts. The direct comparison is against the frozen 8,568-byte detector. The experiment is 10,000 bytes.')
report.text('**'+improved+(improved===1?' recording improved, ':' recordings improved, ')+v.rows.filter(r=>r.base===r.test).length+' tied and '+worse.length+' worsened.** The total changed from '+all.base+' to '+all.test+' over '+num(all.seconds/3600)+' hours. '+(Object.values(v.groups).every(r=>r.pass)?'All historical aggregate limits passed.':'At least one aggregate limit failed.'))
report.table(['Group','Files','Minutes','Frozen','Export','Change','Frozen FP/min','Export FP/min','Cap','Status'],summary)
report.table(['Group','Fewer','Same total','More','Worse %','New FP','Removed FP','Retained FP'],errors)
report.text('## Individual changes')
const head=['ID','Group','Frozen','Export','Change','Kick','Snare','Cymbal','New','Removed']
if(worse.length){
  report.text('These recordings gained false calls overall. The three instrument columns show signed count changes.')
  report.table(head,worse)
}else report.text('No recording had an increase in the total false-call count.')
if(moved.length>worse.length){
  report.text('These recordings had at least one removal or substitution. '+(tied.length?tied.length+' had a different set of errors despite an identical total.':'None exchanged one false call for another at the same total.'))
  report.table(head,moved.filter(t=>!worse.includes(t)))
}
report.text('## By recording type and family')
report.table(['Group','Drum','Frozen','Export','Change','Retained','New','Removed','Files with more'],calls)
report.text('Calls are paired within the same recording and family at ±50 ms here. The downloadable counts include ±25 ms. Matching affects which calls are retained, never the number of predictions on a drumless recording. The veto measures false positives only. It cannot measure drum recall or prove what playing technique caused an error.')
report.text('[All recordings and prior versions](veto-per-recording.csv) · [Every class and recording](veto-changes.csv) · [Summary counts and rates](veto-totals.csv) · [Test panels](TESTS.md) · [All scores](../SCORES.md)')
report.write('scores/VETO')
zip('veto',{lock,source:hash('veto-score'),summary,errors,calls,moved,worse})
console.log(JSON.stringify({summary,worse,errors}))
