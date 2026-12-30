/** Measure the two fresh kits once from the already sealed forecasts.
 * All subgroup counts are diagnostics. No label gets passed to inference.
 */
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {unseal} from '../inputs.mjs'
import {confidence} from '../triple/contrasts6.mjs'
import {root,frozen,lock,hash,labels,flat,windows,pct,num,pp,fraction,sum,csv,zip,metrics,lines,columns,rows,addHeader,additions} from './tables.mjs'

const key='kit-reserve'
const a=frozen('judge-'+key)
const target=unseal(join(root,'transfer-'+key+'.json.targets'))
assert.equal(target.lock,lock)
assert.equal(a.forecast,hash('transfer-'+key))
assert.equal(target.source,a.forecast)
const first=target.rows.filter(t=>t.mask===0)
assert.equal(first.length,384)
const kits=Array.from(new Set(first.map(r=>r.kit)))
assert.deepEqual(kits.sort(),['drs','muldjord'])
const title={all:'Combined',drs:'DRS',muldjord:'Muldjord'}
const methods={base:'Frozen',test:'Export',float:'Float correction'}
const rowsBy=(v,w)=>a.models[v].out[w].extra.rows
const doc=rows()
const index=first.map((_,i)=>i)
for(const j of index)for(let k=0;k<8;k++){
  const t=target.rows[j*8+k]
  assert.equal(first[j].seed,t.seed)
  assert.equal(first[j].kit,t.kit)
  assert.equal(k,t.mask)
}
const select=(f)=>index.filter(i=>f(first[i]))
const mains={3:'bass',5:'piano',9:'strings',null:'none'}
const splits={
  kit:t=>t.kit,
  time:t=>t.sync===0?'exact':'spread',
  snare:t=>t.added[1].weak?'soft':'regular',
  cymbal:t=>t.added[2].source,
  bed:t=>mains[t.main],
  carry:t=>t.carry
}
const counts=(q)=>{
 const n=q.length,arr=f=>flat.map(k=>sum(q,r=>f(r,k)))
 return {groups:n,possible:flat.map(()=>n),matched:arr((t,k)=>t.found[k]),clean:arr((t,k)=>t.true[k]),
    hallucination:arr((t,k)=>t.back[k]),complete:sum(q,r=>r.all),same:sum(q,r=>r.shared),
    pure:sum(q,r=>r.pure),causal:sum(q,r=>+r.true.every(Boolean))}
}
const sets=[['all','all',index]]
for(const [g,f] of Object.entries(splits)){
  const values=Array.from(new Set(first.map(f))).sort()
  for(const name of values){
    assert(name)
    sets.push([g,name,select(t=>f(t)===name)])
  }
}
const kitGroups=sets.filter(r=>r[0]==='kit')
const get=(v,w,j)=>j.map(i=>rowsBy(v,w)[i])
const totals=(v,w,j)=>counts(get(v,w,j))
const sheet=[['group','level','tolerance_ms','variant',...addHeader]]
const ci=[['kit','tolerance_ms','metric','n','base','test','base_pct','test_pct','delta_pp','ci_low_pp','ci_high_pp','resamples']]
const per=[['kit','tolerance_ms','variant','class','clips',...columns,'drumless_fp','active_fp','false_per_min','added_hits','lost_hits','new_fp','removed_fp']]
const controls=[['tolerance_ms','variant','condition','class','pairs','detected_when_present','detected_pct','called_when_removed','called_pct','controlled','controlled_pct',
  ...['invoked','lost','extra','removed'].flatMap(n=>['kick','snare','cymbal'].map(k=>n+'_'+k))]]
const clips=[['group_1based','kit','tolerance_ms','timing','snare','cymbal','bed','carry',...['frozen','export'].flatMap(m=>[
 ...['found','clean','absent_fp'].flatMap(f=>['kick','snare','cymbal'].map(k=>m+'_'+f+'_'+k)),m+'_complete',m+'_same',m+'_controlled',m+'_pure'])]]
const stats={},tables={},checks=[]
const titleMap={minimum:'Lowest recall',kick:'Kick',snare:'Snare',cymbal:'Cymbal',complete:'Complete triple',same:'Same tick',causal:'All pass removal',
 cleanMinimum:'Lowest after removal',cleanSnare:'Controlled snare',cleanCymbal:'Controlled cymbal',guessKick:'Kick when absent',guessSnare:'Snare when absent',guessCymbal:'Cymbal when absent'}
function details(q){return [...q.found,...q.true,...q.back,q.all,q.shared,+q.true.every(Boolean),q.pure]}
for(const w of windows){
 const primary=[],allClips=[],changes=[],loss=[],estimates=[]
 const portions=stats[w]={}
 for(const [g,name,j] of sets){
   const scores={}
   for(const [v,s] of Object.entries(methods)){
     const q=totals(v,w,j)
     scores[v]=q
     if(g==='all')assert.deepEqual(q,a.models[v].out[w].extra.triple)
     if(g==='kit')assert.deepEqual(q,a.models[v].out[w].kits[name].triple)
     sheet.push([g,name,w,s,...additions(q)])
   }
   const x=scores.base,y=scores.test
   const z=flat.map(k=>y.matched[k]-x.matched[k])
   const absent=flat.map(k=>y.hallucination[k]-x.hallucination[k])
   const controlled=flat.map(k=>y.clean[k]-x.clean[k])
   const d=[...z,y.complete-x.complete,y.same-x.same,y.causal-x.causal]
   const decline=[...d,...controlled].some(t=>t<0)||absent.some(t=>t>0)
   if(g!=='all'&&decline)loss.push([g+' / '+name,j.length,z.join(' / '),d.slice(3).join(' / '),controlled.join(' / '),absent.join(' / ')])
   if(!['kit','all'].includes(g))continue
   const kit=title[name]
   const pools=(g==='all'?kitGroups:[[g,name,j]]).map(([,s,ids])=>[get('base',w,ids),get('test',w,ids)])
   // Match the exact preregistered stratum order used by the sealed scorer.
   if(g==='all')pools.splice(0,pools.length,...Object.keys(a.models.base.out[w].kits).map(k=>
     ['base','test'].map(v=>a.models[v].out[w].kits[k].rows)))
   const q=confidence(pools)
   portions[name]=q
   if(g==='all')assert.deepEqual(q,a.book[w].contrast)
   const {intervals}=q
   for(const [k,l] of Object.entries(intervals)){
     const cell=[fraction(l.base,j.length),fraction(l.test,j.length),pp(l.delta),l.bounds.map(b=>num(100*b)).join(' to ')]
     ci.push([kit,w,k,j.length,l.base,l.test,pct(l.base/j.length),pct(l.test/j.length),num(100*l.delta,4),...l.bounds.map(b=>num(b*100,4)),q.draws])
     if(g==='all')estimates.push([titleMap[k],...cell])
   }
   const fmt=(p,r)=>p===r?p:p+' → '+r
   primary.push([kit,j.length,...flat.map(k=>fmt(x.matched[k],y.matched[k])),...['complete','same','causal','pure'].map(k=>fmt(x[k],y[k]))])
   for(const [v,s] of Object.entries(methods)){
     const o=a.models[v].out[w],ref=o.by[g==='all'?'all':'kit/'+name]
     for(const k of [...flat,3]){
       const value=f=>k===3?sum(ref[f]):ref[f][k]
       const m=metrics(value('tp'),value('calls'),value('reference'))
       const incidents=a.incidents[v][w]
       const change=f=>sum(j,i=>sum(incidents.slice(i*8,(i+1)*8),t=>k===3?sum(t.errors,e=>e[f]):t.errors[k][f]))
       const cols=['gained','lost','new','removed'].map(change)
       per.push([kit,w,s,labels[k]??'All',ref.n,...lines(m),value('empty'),value('active'),num(60*m.fp/ref.seconds),...cols])
       if(v==='base')continue
       const before=a.models.base.out[w].by[g==='all'?'all':'kit/'+name]
       const was=f=>k===3?sum(before[f]):before[f][k]
       assert.equal(m.hits-was('tp'),cols[0]-cols[1])
       assert.equal(m.fp-(was('calls')-was('tp')),cols[2]-cols[3])
       if(v!=='test')continue
       const b=metrics(was('tp'),was('calls'),was('reference'))
       allClips.push([kit,labels[k]??'All',fmt(pct(b.p),pct(m.p)),fmt(pct(b.r),pct(m.r)),fmt(pct(b.f),pct(m.f)),
         fmt(was('empty'),value('empty')),fmt(was('active'),value('active')),cols.slice(0,2).join(' / '),cols.slice(2).join(' / ')])
       if(k!==3&&g==='kit')changes.push({kit,family:labels[k],hits:m.hits-b.hits,empty:value('empty')-was('empty'),active:value('active')-was('active')})
     }
   }
   if(w===50&&g==='all'){
       checks.push(['Lower 95% bound for lowest recall above zero',pp(intervals.minimum.bounds[0]),intervals.minimum.bounds[0]>0])
       checks.push(['Lower 95% bound for complete triples above zero',pp(intervals.complete.bounds[0]),intervals.complete.bounds[0]>0])
       checks.push(['No drop in all-three removal controls',x.causal+' → '+y.causal,y.causal>=x.causal])
   }
   if(w===50&&g==='kit'){
      checks.push([kit+' triple hits, no class decreases',z.join(' / '),Math.min(...z)>=0])
      checks.push([kit+' missing-drum alarms, no class increases',absent.join(' / '),Math.max(...absent)<=0])
   }
 }
 if(w===50){
   const worse=changes.filter(t=>t.active>0||t.empty>0)
   checks.push(['No active or drumless FP increase per kit and family',worse.length+' of '+changes.length+' worse',worse.length===0])
   const less=changes.filter(t=>t.hits<0)
   checks.push(['No drop in hits per kit and family',less.length+' of '+changes.length+' worse',less.length===0])
 }
 for(const i of index){
    const t=first[i]
    clips.push([i+1,t.kit,w,...['time','snare','cymbal','bed','carry'].map(g=>splits[g](t)),...['base','test'].flatMap(v=>details(rowsBy(v,w)[i]))])
 }
 for(const [v,s] of Object.entries(methods))for(const [name,arr] of Object.entries(a.models[v].out[w].extra.effects)){
    for(const [k,r] of arr.entries())if(r.n)controls.push([w,s,name,labels[k],r.n,r.correct,pct(r.correct/r.n),r.already,pct(r.already/r.n),
       r.rescued,pct(r.rescued/r.n),...r.invoked,...r.lost,...r.extra,...r.removed])
 }
 tables[w]={primary,estimates,allClips,loss,changes}
}
csv('fresh-strata',sheet)
csv('fresh-intervals',ci)
csv('fresh-panels',per)
csv('fresh-controls',controls)
csv('fresh-groups',clips)
zip('fresh',{lock,forecast:a.forecast,truth:a.truth,tests:hash('judge-'+key),stats,checks,tables})
doc.text('# Fresh-kit test · simultaneous drums')
doc.text('**Keep the frozen control.** The weakest triple recall increased by three hits. Its paired 95% interval includes zero. A measurable increase in complete triples does not resolve that uncertainty. The historical 540 checks also found extra kicks. [All test panels](TESTS.md) · [Development results](../SCORES.md) · [Rules fixed before testing](../../../scripts/research/listening/triple/TRANSFER.md)')
doc.text('The worker made one sealed pass on 384 backgrounds containing material from two withheld kits. All eight on and off combinations of three drum classes were rendered on each background. There were 3,072 clips, 6,984 reference events and 384 full additions. Each session contributed 192 backgrounds. Prior decays and accompaniment were held constant inside a group. These are controlled mixtures of recorded sounds. Generalization to an arbitrary song or drum kit is unproven.')
doc.text('## Decision checks at ±50 ms')
doc.table(['Requirement','Measurement','Outcome'],checks.map(([name,value,ok])=>[name,value,ok?'Pass':'Fail']))
doc.text('K, S and C mean kick, snare and cymbal. The frozen control comes first. A shared tick requires three true matches at the identical detector timestamp. The removal control also asks whether each detection disappears when that drum is taken out of the mix. A complete triple without extras instead requires zero unmatched calls in the full clip.')
for(const w of windows){
  const m=tables[w]
  doc.text('## Triple additions at ±'+w+' ms')
  doc.table(['Kit','Backgrounds','K','S','C','Complete','Same tick','All pass removal','No extras'],m.primary)
  doc.text('### Paired results at ±'+w+' ms')
  doc.table(['Measure','Frozen','Export','Difference','95% interval, pp'],m.estimates)
  doc.text('### All eight combinations at ±'+w+' ms')
  doc.table(['Kit','Class','Precision','Recall','F1','Drumless FP','Active FP','Hits gained / lost','FP new / removed'],m.allClips)
  doc.text('### Subgroups with a decline at ±'+w+' ms')
  if(m.loss.length)doc.table(['Condition','N','K / S / C change','Complete / same / controlled','Controlled K / S / C','Absent FP K / S / C'],m.loss)
  else doc.text('No decrease in triple matches, removal-controlled matches or shared-tick counts, and no increase in missing-drum calls for the listed types of mixture. Individual call changes are still tabulated separately.')
}
doc.text('## How to interpret the intervals')
doc.text('The paired intervals resample complete backgrounds 5,000 times within each kit. The lowest recall is recalculated in every draw. The two kits are held fixed, so the intervals describe variation among backgrounds within those kits. No tests were used to choose another model. A lower bound of zero fails the requirement of a strictly positive lower bound. Subgroups overlap and cannot be summed.')
doc.text('The table on all combinations includes earlier attacks and tails that add reference events. Counts in the triple table score only the three added contacts. In the separate all-panels file, three-way groups may be found anywhere in the reference by timing. That count need not match the controlled additions.')
doc.text('[Paired intervals](fresh-intervals.csv) · [Per-kit rates](fresh-panels.csv) · [Every matched group](fresh-groups.csv) · [Kit, velocity, timing, cymbal type, accompaniment and tails](fresh-strata.csv) · [All addition controls](fresh-controls.csv) · [Machine-readable report](fresh.json.gz)')
doc.text('Sealed prediction SHA-256 `'+a.forecast+'`. Test result SHA-256 `'+hash('judge-'+key)+'`.')
doc.write('scores/FRESH')
console.log('Checks',JSON.stringify(checks))
