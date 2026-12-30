/** Public results are regenerated from sealed numerical evidence only.
 * Pass the private evaluation root, output directory, selection and replay.
 * No recording identifiers, paths, waveforms or spectral features exported.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {sha,unseal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {criteria,terse} from '../triple/validation6.mjs'
import {confidence} from '../triple/contrasts6.mjs'

const [root,out,selection,replay,stage='development']=process.argv.slice(2)
const {lock,spec}=held()
const load=k=>unseal(join(root,k+'.json')),hash=k=>sha(file(join(root,k+'.json')))
const record=load(replay+'-analysis'),before=load('prior-dev-results')
const pick=load(selection),item=load(selection+'-wire').rows.allOverlaps
const old=unseal(join(root,'..','ghost','book.json'))
const current=record.models.allOverlaps
assert.equal(old.headline.lock,lock)
assert.equal(before.lock,lock)
assert.equal(record.lock,lock)
assert.equal(record.selection,hash(selection+'-wire'))
assert.equal(record.prior,hash('prior-dev-results'))
assert.equal(current.digest,item.digest)
assert.deepEqual(item.choice,pick.chosen.allOverlaps)
const d=join(out,'scores')
mkdirSync(d,{recursive:true})
const p=q=>Number.isFinite(q)?(q*100).toFixed(2)+'%':'—'
const n=q=>Number.isFinite(q)?q.toFixed(2):'—'
const count=(a,b)=>a+'/'+b+' · '+p(a/b)
const sign=x=>x>0?'+'+x:String(x)
const pp=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?sign(Number((100*(b-a)).toFixed(2)))+' pp':'—'
const sum=(list,f)=>list.reduce((s,x)=>s+f(x),0)
const zip=a=>gzipSync(Buffer.from(JSON.stringify(a)+'\n'),{level:9})
const token=x=>{const z=String(x??'');return /[,"\n]/.test(z)?'"'+z.replaceAll('"','""')+'"':z}
const csv=(name,rows)=>{
   const m=rows[0].length
   assert(rows.every(r=>r.length===m))
   save(join(d,name+'.csv'),rows.map(r=>r.map(token).join(',')).join('\n')+'\n')
}
const sections=Object.keys(before.sets)
const labels=['Kick','Snare','Cymbal']
const panels=['Original','Harder','Development kit','Dense mixes','Pitched negatives','String negatives','Quiet mixes','Calibration','Matched contrast','Snare wires','Gogodze additions','Wilkinson additions']
const family=k=>k===3?'Pooled':labels[k]
const headline=v=>criteria(Object.fromEntries(sections.map(k=>[k,terse(v[k])])),before.sets)
const baseline=headline(before.sets)
const ids=['Frozen','Experiment']
const x=[before.sets,current.sets]
const brief=[baseline,current.audit]
const md=[]
function text(s){md.push(s,'')}
function table(t,rows){
   const line=row=>'| '+row.join(' | ')+' |'
   md.push(line(t),line(t.map((_,j)=>j?'---:':'---')))
   for(const row of rows){assert.equal(row.length,t.length);md.push(line(row))}
   md.push('')
}
const at=(r,tol)=>r.details[tol]
const score=(r,k)=>k===3?r.body.total:r.body.per[k]
const combo=(sets,w,k)=>{
   const rows=sections.map(u=>at(sets[u],w)),s=f=>sum(rows,r=>f(r))
   const hits=s(r=>score(r,k).hits),calls=s(r=>score(r,k).detected),ref=s(r=>score(r,k).reference)
   const extra=calls-hits,seconds=s(r=>r.body.seconds)
   return {hits,calls,ref,extra,p:hits/calls,r:hits/ref,f:2*hits/(calls+ref),rate:60*extra/seconds,
     empty:s(r=>k===3?r.body.missing.count:r.body.missing.byClass[k]),seconds}
}
function triple(sets,w){
   const t=sections.slice(-2).map(u=>at(sets[u],w).extra.triple)
   return Object.fromEntries(Object.keys(t[0]).map(k=>[k,Array.isArray(t[0][k])?
      labels.map((_,j)=>sum(t,r=>r[k][j])):sum(t,r=>r[k])]))
}
const verify=triple(current.sets,50)
assert.deepEqual(verify,current.pooled)
const grids=[50,25]
const total=combo(x[0],50,3)
const trials=sum(sections,k=>x[0][k].details[50].body.trials)
const confirmed=stage==='transfer'
const heldLink=confirmed?'[Independent results and decision](TRANSFER.md)':'[Test scores as they finish](scores/TESTS.md)'
text('# Sundrift · Offline drum scores')
text('**'+heldLink+'** · [Research](TRIPLE.md) · [Frozen control](GHOST.md) · [Playable version](https://github.com/MisterBottom-png/channel4/tree/sundrift) · [Numerical files](scores)')
text('The comparison uses the frozen **'+spec.bytes.toLocaleString('en-US')+'-byte** detector and a **'+item.bytes.toLocaleString('en-US')+'-byte** research export. These are development results on '+trials.toLocaleString('en-US')+' clips with '+total.ref.toLocaleString('en-US')+' labelled events. Multiple variants share a background. These scores describe controlled mixtures and do not estimate accuracy on complete songs. The playable version is unchanged.')
text('[Every quiet snare and miss stage](scores/TRACE.md) · [One-time test on two unseen kits](scores/FRESH.md) · [All 114 saved fits and 17 export trials](scores/EXPERIMENTS.md)')
text('[Music, melody and structure results](scores/MUSIC.md) · [Earlier eight-sheet workbook](scores/initial-results.xlsx) · [Single transfer protocol](../../scripts/research/listening/triple/TRANSFER.md)')
if(confirmed)text('[Offline viewer and all CSV files](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/Sundrift-Results.zip) · [Browser timings](scores/BROWSER.md) · [Guide to every table](scores/README.md) · [Rebuild the model](../../scripts/research/listening/triple-report/README.md)')
text('## What changed')
const core=x.map(r=>combo(r,50,3))
table(['Pooled at ±50 ms','Frozen','Experiment','Difference'],[
   ...[['Precision','p'],['Recall','r'],['F1','f']].map(([l,k])=>[l,p(core[0][k]),p(core[1][k]),pp(core[0][k],core[1][k])]),
   ...[['Matched hits','hits'],['Detections','calls'],['False calls','extra']].map(([l,k])=>[l,...core.map(a=>a[k]),sign(core[1][k]-core[0][k])]),
   ['False calls per minute',...core.map(a=>n(a.rate)),n(core[1].rate-core[0].rate)]
])
const compare=(l,k,target)=>[l,...brief.map(t=>p(k(t.q))),pp(...brief.map(t=>k(t.q))),target]
text('## Development requirements')
table(['Measure','Frozen','Experiment','Change','Goal'],[
   compare('Original · mean class F1',r=>r.original,'≥93%'),
   compare('Harder · mean class F1',r=>r.broad,'≥90%'),
   compare('Development kit F1',r=>r.kit.f,'≥85%'),
   compare('Kit snare precision',r=>r.snare.p,'≥79.38%'),
   compare('Kit snare recall',r=>r.snare.r,'≥75%'),
   compare('Dense F1',r=>r.dense.f,'≥66.03%'),
   compare('Dense precision',r=>r.dense.p,'—'),
   compare('Dense recall',r=>r.dense.r,'≥40%'),
   compare('Quiet mix F1',r=>r.mix.f,'—'),
   ['Quiet snares',...brief.map(t=>count(t.q.ghost,684)),sign(brief[1].q.ghost-brief[0].q.ghost),'≥74'],
   ...[['Dense false calls',t=>t.q.dense.extra,'≤81'],['Quiet panel · drumless',t=>t.q.mix.empty,'≤29'],
        ['Quiet panel · with drums',t=>t.q.mix.extra-t.q.mix.empty,'≤159'],['False kicks near bass',t=>t.bass,'≤20']].map(([l,f,g])=>[l,...brief.map(f),sign(f(brief[1])-f(brief[0])),g])
])
text('The bass count is based on the nearest annotated excitation. It cannot establish the cause. The recent experiment passed **'+count(current.registered,27)+'** registered cutoff checks. Requiring all tighter nominal conditions simultaneously gave **'+count(current.strict,27)+'**. [Every cutoff and failure](scores/cutoffs.csv)')
const calibration=[['kick_shift','snare_shift','cymbal_shift','original_macro_f1_pct','harder_macro_f1_pct','kit_f1_pct','kit_snare_precision_pct','kit_snare_recall_pct','dense_precision_pct','dense_recall_pct','dense_f1_pct','dense_fp','quiet_found','quiet_recall_pct','drumless_fp','with_drums_fp','bass_fp','registered','stricter','failed_stricter_checks']]
for(const q of current.checks)calibration.push([...q.shift.map(t=>(t-1)*.01),...[q.original,q.broad,q.kit.f,q.snare.p,q.snare.r,q.dense.p,q.dense.r,q.dense.f].map(p),q.dense.extra,q.ghost,p(q.ghost/684),q.mix.empty,q.mix.extra-q.mix.empty,q.bass,q.pass27,q.passStrict,Object.keys(q.tough).filter(k=>!q.tough[k]).join(' ')])
csv('cutoffs',calibration)
text('## Three drums in the same mixture')
text('Each of the 384 matched backgrounds is rendered eight ways. Complete means every added drum matched within the tolerance. Same tick means all three matched at one 5 ms proposal. A removal control requires the right hit to disappear when just that drum is taken out. The 136 synchronous additions form a narrower subset.')
const paired=[]
for(const w of grids){
   const q=x.map(sets=>triple(sets,w))
   const a=confidence(sections.slice(-2).map(k=>x.map(sets=>at(sets[k],w).extra.rows)))
   paired.push(a)
   const rows=[]
   const add=(l,f,z=384,field=null)=>{
      const [u,v]=q.map(f),bounds=field&&a.intervals[field].bounds
      rows.push([l,count(u,z),count(v,z),pp(u/z,v/z),bounds?bounds.map(n=>sign(Number((100*n).toFixed(2)))).join(' to '):'—'])
   }
   for(const [k,l] of labels.entries())add(l,r=>r.matched[k],384,l.toLowerCase())
   add('Lowest recall',r=>Math.min(...r.matched),384,'minimum')
   add('Complete',r=>r.complete,384,'complete')
   add('Same tick',r=>r.same,384,'same')
   add('All three pass removals',r=>r.causal,384,'causal')
   add('Complete without extras',r=>r.pure)
   for(const [k,l] of labels.entries()){
      add(l+' passes removal',r=>r.clean[k])
      add(l+' fired when removed',r=>r.hallucination[k])
   }
   for(const [k,l] of ['Complete','Same tick',...labels].entries())add(l+' · synchronous',(_,j)=>current.clocks[j?'trial':'base'][w===50?0:1][k+3],136)
   text('### ±'+w+' ms')
   table(['Measure','Frozen','Experiment','Change','95% interval, pp'],rows)
}
text('Intervals use 5,000 paired resamples of backgrounds within the two development kits. They exclude uncertainty from selecting the models or changing kits. Percentage points are abbreviated pp. An em dash marks a rate with no denominator or an uncomputed interval. Negative-only panels are judged by false calls. Changes use the unrounded scores.')
text('## All clips by class')
const totals=[],changes=[]
for(const w of grids)for(const k of [3,0,1,2]){
  for(const [j,sets] of x.entries()){
     const v=combo(sets,w,k)
     totals.push([w,family(k),ids[j],v.ref,v.hits,v.ref-v.hits,v.extra,n(v.rate),p(v.p),p(v.r),p(v.f)])
  }
  if(k!==3){
     const u=sections.map(z=>current.traced[z][w].changes[k])
     changes.push([w,family(k),...['gained','lost','new','removed','retained'].map(g=>sum(u,s=>s[g]))])
  }
}
table(['±ms','Class','Version','True events','Found','Missed','False','False/min','Precision','Recall','F1'],totals)
text('### Gains and losses, counted separately')
table(['±ms','Class','Hits gained','Hits lost','False added','False removed','False retained'],changes)
text('## Individual panels')
text('These panel rows pool class counts. The first two acceptance gates above instead average the three class F1 values equally. The development kit of 540 clips is separate from the historical 540.')
const full=[['panel','model','window_ms','class','clips','seconds','truth','found','missed','calls','false','false_per_min','drumless_false','drumless_fp_per_min','active_false','active_fp_per_min','precision_pct','recall_pct','f1_pct','mean_abs_ms','median_abs_ms','median_signed_ms','p95_abs_ms']]
const recalls=[['panel','model','window_ms','subgroup','class','found','truth','recall_pct']]
const effects=[['panel','model','window_ms','comparison','class','pairs','correct','correct_pct','already_fired','already_pct','passes_removal','passes_removal_pct','kick_gained','snare_gained','cymbal_gained','kick_lost','snare_lost','cymbal_lost','kick_false_added','snare_false_added','cymbal_false_added','kick_false_removed','snare_false_removed','cymbal_false_removed']]
const shifts=[['panel','window_ms','class','gained','lost','false_added','false_removed','false_retained','proposals','truth','available','max_with_spacing','above_threshold_and_spaced','no_proposal','invalid','under_0.10','under_cutoff','suppressed','contention','matched']]
for(const w of grids){
   const rows=[]
   for(const [i,key] of sections.entries()){
      const a=x.map(r=>at(r[key],w).body)
      const f=a.map(u=>u.total.reference?u.total.f1:null)
      rows.push([panels[i],a[0].trials,...a.map(u=>u.total.reference?u.total.hits+'/'+u.total.reference:'—'),...f.map(p),pp(...f),...a.map(u=>u.total.extra)])
      for(const [j,sets] of x.entries()){
         const b=at(sets[key],w),y=b.body
         for(const k of [3,0,1,2]){
            const u=score(b,k)
            const neg=k===3?y.missing.count:y.missing.byClass[k],act=u.extra-neg
            full.push([key,ids[j],w,family(k),y.trials,n(y.seconds),u.reference,u.hits,u.missed,u.detected,u.extra,n(u.extra*60/y.seconds),neg,n(neg*60/y.missing.seconds),act,n(act*60/(y.seconds-y.missing.seconds)),...[u.precision,u.recall,u.f1].map(m=>u.reference?p(m):'—'),n(u.meanAbsMs),n(u.medianAbsMs),n(u.medianMs),n(u.p95AbsMs)])
         }
         for(const [sub,v] of Object.entries(b.recalls))for(const [k,l] of labels.entries())if(v.positive[k])
            recalls.push([key,ids[j],w,sub,l,v.matched[k],v.positive[k],p(v.matched[k]/v.positive[k])])
         for(const [sub,group] of Object.entries(b.extra?.effects??{}))for(const [k,l] of labels.entries()){
            const v=group[k]
            if(v.n)effects.push([key,ids[j],w,sub,l,v.n,v.correct,p(v.correct/v.n),v.already,p(v.already/v.n),v.rescued,p(v.rescued/v.n),...v.invoked,...v.lost,...v.extra,...v.removed])
         }
      }
      const z=current.traced[key][w]
      for(const [k,l] of labels.entries()){
         const v=z.changes[k]
         shifts.push([key,w,l,v.gained,v.lost,v.new,v.removed,v.retained,z.proposals,z.notes[k],z.raw[k],z.spaced[k],z.qualified[k],...z.path[k]])
      }
   }
   text('### Development at ±'+w+' ms')
   table(['Panel','Clips','Frozen hits','Test hits','Frozen F1','Test F1','Δ F1','Frozen FP','Test FP'],rows)
}
csv('panels',full);csv('recall',recalls);csv('paired-additions',effects);csv('stages',shifts)
text('## Calibrated experiments')
text('Each line uses the best permitted low network for that upper network, including both timing guards. This is a joint development comparison. The [controlled trials](TRIPLE.md) hold other factors fixed. Improving one column alone cannot select an export. All choices use the same frozen comparison.')
const trained=[['upper','low','mode','triple_kick','triple_kick_pct','triple_snare','triple_snare_pct','triple_cymbal','triple_cymbal_pct','min_recall_pct','passes_removal_kick','passes_removal_snare','passes_removal_cymbal','complete','complete_pct','same_tick','same_pct','all_removals','all_removals_pct','sync_complete','sync_same','quiet_hits','quiet_pct','bass_fp','total_fp','total_hits']]
const arms=[]
for(const [name,v] of Object.entries(pick.leaders)){
   const a=v.stats.map(t=>t[0]),b=v.stats.map(t=>t[1]),[all,same,causal,sc,ss]=v.clock[0],mode=v.banks[1].split('/')[1]
   const ghost=v.stats[1][6],bass=v.stats[0][5]
   arms.push([name,a.join(' / '),p(Math.min(...a)/384),count(all,384),count(same,384),count(causal,384),count(ghost,684),bass])
   trained.push([name,v.banks[0],mode,...a.flatMap(t=>[t,p(t/384)]),p(Math.min(...a)/384),...b,all,p(all/384),same,p(same/384),causal,p(causal/384),sc,ss,ghost,p(ghost/684),bass,-v.rank[7],v.rank[9]])
}
csv('heads',trained)
table(['Upper network','K / S / C of 384','Minimum','Complete','Same tick','All removals','Quiet','Bass FP'],arms)
text('## Earlier tests')
text(confirmed?'These are the benchmarks of the frozen control. See the [transfer report](TRANSFER.md) for the comparison with the final experiment.':'These are previous tests of the **frozen control only**. See the [separate comparison](scores/TESTS.md) for all test panels scored so far. Historical scores cannot guide model choice.')
const names=['Historical 540','Historical 1,080','Original reserved','Harder reserved','Pitched reserved','String recordings','Other kits','Sympathetic wire','Quiet repeat','Dense repeat']
const past=Object.entries(old.heldOut)
const pastCsv=[['panel','version','clips','drumless_clips','labelled','found','detected','false','drumless_false','drumless_fp_per_min','active_false','active_fp_per_min','precision_pct','recall_pct','f1_50_pct','f1_25_pct','quiet_found','quiet_total','quiet_pct']]
for(const [key,v] of past)for(const [which,r] of Object.entries(v.summary))
   pastCsv.push([key,which==='next'?'frozen_8568B':old.methods[which],r.trials,r.negative,r.reference,r.hits,r.calls,r.extra,r.empty,n(r.emptyPerMinute),r.active,n(r.activePerMinute),...[r.precision,r.recall,r.f1,r.f25].map(m=>r.reference?p(m):"—"),r.found,r.weak,p(r.weakRecall)])
csv('history',pastCsv)
table(['Panel','Clips','Found','Precision','Recall','F1 50','F1 25','Drumless FP','Active FP'],past.map(([key,v],i)=>{
    const t=v.summary.next
    return [names[i],t.trials,t.reference?t.hits+'/'+t.reference:'—',...[t.precision,t.recall,t.f1,t.f25].map(u=>t.reference?p(u):'—'),t.empty,t.active]
}))
text('### Export and reproducibility')
text('Frozen '+spec.bytes+' bytes in JSON and '+spec.binary+' bytes binary. Research export '+item.bytes+' bytes in JSON and '+item.binary+' bytes binary. The complete file includes weights, feature identifiers, cutoff and quantization values, digest, text envelope and final newline. Budget used '+p(item.bytes/10000)+'.')
text('The JavaScript evaluator reproduced '+current.checked.toLocaleString('en-US')+' exported decisions from the independent numerical implementation with '+current.flips+' threshold disagreements and a maximum score error of '+current.error.toExponential(3)+'. This is implementation parity. Converting float weights to INT8 can still change individual decisions.')
text('Export SHA-256 `'+item.digest+'`. The selected low and high networks are `'+item.choice.banks.join('` and `')+'`. The original game files and frozen weights stay separate.')
text('### Tables and research')
text('[All panels and class metrics](scores/panels.csv) · [Subgroup recall](scores/recall.csv) · [Matched additions and removals](scores/paired-additions.csv) · [Miss stages](scores/stages.csv) · [27 cutoffs](scores/cutoffs.csv) · [Upper-head comparisons](scores/heads.csv) · [Historical versions](scores/history.csv) · [75 drumless recordings](scores/VETO.md) · [Earlier recording counts](ghost-veto.csv) · [Machine-readable comparison](scores/development.json.gz)')
text('[Research sources](RESEARCH.md) · [Structure](STRUCTURE.md) · [Arrangement](ARRANGEMENT.md) · [Earlier analysis](EXPERIMENTS.md) · [Percussion](PERCUSSION.md) · [Quiet hits](QUIET.md) · [Previous control](GHOST.md) · [Simultaneous hits](TRIPLE.md)')
const content=md.join('\n')
assert(!/NaN|undefined|Infinity/.test(content))
save(join(out,'SCORES.md'),content)
save(join(d,'development.json.gz'),zip({lock,current:current.digest,protocol:hash(selection),replay:hash(replay+'-analysis'),
  scope:'training and development only',models:ids,metrics:grids.map(w=>[w,x.map(set=>[3,0,1,2].map(k=>combo(set,w,k)))]),
  intervals:paired,clocks:current.clocks,controls:brief,ablation:pick.leaders,cutoffs:current.checks}))
console.log(trials,core,verify,current.digest)
