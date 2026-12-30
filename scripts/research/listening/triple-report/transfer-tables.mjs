/** Read only sealed scores, in fixed order. Regenerate after each set.
 * Labels, intermediate activations and forecasts stay in the local study.
 */
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {panels,novel} from '../triple/transfer6.mjs'
import {root,frozen,lock,spec,hash,labels,flat,windows,pct,num,pp,fraction,sum,csv,zip,metrics,lines,columns,rows} from './tables.mjs'

const variants=['base','float','test']
const names=['Frozen','Float correction','Export']
const title={diagnostic:'Historical 540',hidden:'Historical 1,080','kit-reserve':'Fresh kits',
 'first-reserve':'Original reserve','broad-reserve':'Harder reserve','noise-reserve':'Pitched reserve',
 'strings-fresh':'String clips','stress-fresh':'Other kits','stress-replica':'Quiet repeat','density-replica':'Dense repeat','wire-blind':'Wire resonance'}
const order=['diagnostic','hidden',novel,...panels.filter(k=>![novel,'hidden','diagnostic'].includes(k))]
const ready=order.filter(k=>existsSync(join(root,'judge-'+k+'.json.seal')))
if(process.argv.includes('--complete'))assert.deepEqual(ready,order)
const recording=Object.fromEntries(ready.map(k=>{
 const obj=frozen('judge-'+k)
 assert.equal(hash('transfer-'+k),obj.forecast)
 assert.equal(k,obj.key)
 assert.equal(!!obj.prior,k!==novel)
 return [k,obj]
}))
const meta=['panel','tolerance_ms','variant']
const rates=[...columns,'fp_per_min','drumless_fp','drumless_fp_per_min','active_fp','active_fp_per_min']
const all=[[...meta,'drum','clips','duration_s','drumless_clips','drumless_s',...rates,'median_signed_ms','median_abs_ms','mean_abs_ms','p95_abs_ms']]
const head=['new','removed','retained','gained','lost']
const clips=[['panel','clip_1based','tolerance_ms','contains_drums',...labels.flatMap(k=>head.map(f=>k.toLowerCase()+'_'+f)),...head.map(f=>'all_'+f)]]
const changes=[['panel','tolerance_ms','drum',...head,'base_false','test_false','base_tp','test_tp']]
const causes=[[...meta,'scope','drum','targets','no_candidate','invalid','under_0.10','remaining_under_cut','suppressed','other_reference','matched','recall_pct']]
const bounds=[[...meta,'drum','targets','candidates','raw_available','after_spacing','qualified','above_cut_proposals','matched','available_pct','spacing_pct','qualified_pct','recall_pct']]
const triples=[[...meta,'groups','exact_input','common_candidate','common_spaced','simultaneous_qualified','has_common_output','complete','same_tick','no_extras','exact_input_on_grid',
   'kick','snare','cymbal','common_pct','complete_pct','same_pct','clean_pct','exact_input_on_grid_pct']]
const groups=[[...meta,'subgroup','drum','clips','drumless_clips','duration_s','drumless_s',...rates]]
const subset=[[...meta,'subgroup','drum','references','matched','recall_pct']]
const overlapGroups=[[...meta,'subgroup','n','quiet_n','quiet_hits','quiet_pct',
   ...['kick','snare','cymbal'].flatMap(k=>[k+'_n',k+'_hits',k+'_recall_pct'])]]
const flips=[['panel','scores','k_disagreements','s_disagreements','c_disagreements','pct','max_k','max_s','max_c','float_tp','int8_tp','float_fp','int8_fp']]
const diffs=[['panel','tolerance_ms','clusters','frozen_f1_pct','export_f1_pct','delta_pp','ci_low_pp','ci_high_pp','added_errors','removed_errors','added_tp','lost_tp']]
const mk=(tp,calls,ref,empty,sec,neg)=>{
  const o=metrics(tp,calls,ref),active=o.fp-empty
  return [...lines(o),num(o.fp*60/sec),empty,num(empty*60/neg),active,num(active*60/(sec-neg))]
}
const time=x=>x==null?'—':num(x,4)
const archive={lock,model:spec.digest,scores:{}}
for(const [key,a] of Object.entries(recording)){
 const {models,book,incidents,delta}=a
 const b=archive.scores[key]={forecast:a.forecast,prior:a.prior,truth:a.truth,hash:hash('judge-'+key),book,delta,methods:{}}
 const base=models.base.out,test=models.test.out
 const f=models.float.out[50].body.total,g=test[50].body.total
 flips.push([key,delta.count,...delta.flips,pct(sum(delta.flips)/delta.count,6),...delta.max,f.hits,g.hits,f.extra,g.extra])
 for(const w of windows){
   const existing=base[w],current=test[w],q=current.z
   const total=x=>Object.fromEntries(head.map(s=>[s,sum(x,u=>u[s])]))
   const cc=incidents.test[w]
   const n=q.changes.map((_,k)=>total(cc.map(r=>r.errors[k])))
   assert.deepEqual(n,q.changes)
   const agg=total(n)
   const old=existing.body.total,now=current.body.total
   const yy=book[w].paired
   const point=now.reference?[pct(old.f1),pct(now.f1),...[(now.f1-old.f1),...yy.delta].map(t=>num(t*100,4))]:Array(5).fill('—')
   diffs.push([key,w,yy.n,...point,agg.new,agg.removed,agg.gained,agg.lost])
   for(const [j,{active,errors}] of cc.entries()){
     clips.push([key,j+1,w,active,...[...errors,total(errors)].flatMap(t=>head.map(s=>t[s]))])
   }
   for(const [k,part] of [...n,agg].entries()){
     const get=s=>k===3?s.body.total:s.body.per[k],l=get(existing),r=get(current)
     assert.equal(l.hits+part.gained-part.lost,r.hits)
     assert.equal(l.extra,part.removed+part.retained)
     assert.equal(r.extra,part.new+part.retained)
     changes.push([key,w,labels[k]??'All',...head.map(s=>part[s]),l.extra,r.extra,l.hits,r.hits])
   }
   for(const [i,v] of variants.entries()){
     const o=models[v].out[w],{body,z}=o,neg=body.missing
     const meta=[key,w,names[i]]
     ;(b.methods[v]??={})[w]={body,z,recalls:o.recalls,confusion:o.confusion,kits:Object.fromEntries(Object.entries(o.kits).map(([kit,r])=>[kit,r.triple])),triple:o.extra?.triple}
     for(const [k,c] of [...body.per,body.total].entries()){
       const empty=k===3?neg.count:neg.byClass[k]
       all.push([...meta,labels[k]??'All',body.trials,num(body.seconds,4),neg.trials,num(neg.seconds,4),
           ...mk(c.hits,c.detected,c.reference,empty,body.seconds,neg.seconds),...[c.medianMs,c.medianAbsMs,c.meanAbsMs,c.p95AbsMs].map(time)])
     }
     for(const k of flat){
       const den=z.notes[k]
       bounds.push([...meta,labels[k],den,z.proposals,z.raw[k],z.spaced[k],z.qualified[k],z.above[k],z.path[k][6],
          ...[z.raw[k],z.spaced[k],z.qualified[k],z.path[k][6]].map(c=>pct(c/den))])
       for(const [scope,line] of [['all',z.path[k]],['concurrent',z.overlap[k]],['three-way',z.triple.path[k]],...(k===1?[['quiet',z.weak]]:[])]){
          const n=sum(line)
          causes.push([...meta,scope,labels[k],n,...line,pct(line[6]/n)])
       }
     }
     const t=z.triple
     triples.push([...meta,t.notes,t.exactInput,t.common,t.spacedCommon,t.above,t.active,t.matched,t.shared,t.clean,t.exactGrid,
       ...t.path.map(c=>c[6]),...[t.common,t.matched,t.shared,t.clean].map(v=>pct(v/t.notes)),pct(t.exactGrid/t.exactInput)])
     for(const [name,r] of Object.entries(o.recalls))for(const k of flat)if(r.positive[k])
        subset.push([...meta,name,labels[k],r.positive[k],r.matched[k],pct(r.matched[k]/r.positive[k])])
     for(const [name,r] of Object.entries(o.by)){
        overlapGroups.push([...meta,name,r.n,r.weak,r.found,pct(r.found/r.weak),
           ...flat.flatMap(k=>[r.overlap[k],r.recovered[k],pct(r.recovered[k]/r.overlap[k])])])
        for(const k of [...flat,3]){
           const get=v=>k===3?sum(r[v]):r[v][k]
           groups.push([...meta,name,labels[k]??'All',r.n,r.negative,num(r.seconds,4),num(r.emptySeconds,4),
             ...mk(get('tp'),get('calls'),get('reference'),get('empty'),r.seconds,r.emptySeconds)])
        }
     }
   }
 }
}
for(const [filename,data] of Object.entries({panels:all,clips,changes,causes,capacity:bounds,triples,groups,overlaps:overlapGroups,subsets:subset,quantization:flips,deltas:diffs}))csv('transfer-'+filename,data)
zip('transfer',archive)
const report=rows()
report.text('# Sundrift · Independent and historical scores')
const done=ready.length===order.length
report.text((done?'[Decision and remaining limits](../TRANSFER.md)':'**Scoring in progress.** '+ready.length+' of '+order.length+' test panels scored.')+' · [Development results](../SCORES.md) · [Frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599)')
report.text('[Unseen kits and intervals](FRESH.md) · [All development trials](EXPERIMENTS.md)')
report.text('Each row compares the 8,568-byte frozen control and the single 10,000-byte export. Only the two fresh drum kits provide a new test. Historical scores, other reserves and replications never enter selection. The playable version is unchanged. Pairs in a cell show the control first. All differences use unrounded values.')
const display=(a,b)=>a===b?String(a):a+' → '+b
for(const w of windows){
 report.text('## ±'+w+' ms')
 const scores=[],parts=[],loss=[]
 for(const k of ready){
    const t=recording[k],old=t.models.base.out[w],now=t.models.test.out[w]
    const {body:a}=old,{body:b,z}=now
    const both=(f)=>display(f(a),f(b))
    const y=t.book[w].paired
    const f=r=>r.total.reference?pct(r.total.f1):'—'
    scores.push([title[k],b.trials,b.total.reference,both(r=>r.total.hits),both(r=>r.total.reference?pct(r.total.precision):'—'),both(r=>r.total.reference?pct(r.total.recall):'—'),both(f),both(r=>r.total.extra),both(r=>num(r.extraPerMinute))])
    const c=z.changes
    const difference=b.total.reference?[pp(b.total.f1-a.total.f1),y.delta.map(x=>num(100*x)).join(' to ')]:['—','—']
    loss.push([title[k],...difference,both(r=>r.missing.count),both(r=>r.total.extra-r.missing.count),...['new','removed','gained','lost'].map(s=>sum(c,r=>r[s]))])
    for(const j of flat){
      const unit=u=>u.per[j]
      const g=r=>b.total.reference&&unit(r).reference?fraction(unit(r).hits,unit(r).reference):'—'
      parts.push([title[k],labels[j],both(g),both(r=>unit(r).detected?pct(unit(r).precision):'—'),both(r=>unit(r).reference?pct(unit(r).f1):'—'),both(r=>unit(r).extra),c[j].new,c[j].removed,c[j].gained,c[j].lost])
    }
 }
 report.table(['Panel','Clips','Hits in labels','Matched','Precision','Recall','F1','False','False/min'],scores)
 report.text('### Changes at ±'+w+' ms')
 report.table(['Panel','F1 change','95% interval, pp','Drumless FP','Active FP','New FP','Removed FP','Gained hits','Lost hits'],loss)
 report.text('### Each instrument at ±'+w+' ms')
 report.table(['Panel','Family','Matches and recall','Precision','F1','False','New FP','Removed FP','Gained hits','Lost hits'],parts)
}
if(recording.hidden&&recording.diagnostic){
 report.text('## What the two historical checks reveal')
 report.text('The 1,080-case result gained five true kicks but lost one true cymbal. It introduced five false kicks and removed three. None of the 72 tagged triple groups improved. All 40 missed snares in those groups had a candidate below cutoff. Snare recall across that entire panel stayed at 148/319. In the 540 clips, all 102 missed cymbals had a proposal but its best local score did not reach cutoff. Increasing sensitivity is risky because the control already made 86 errors on that panel.')
 const tr=[]
 for(const k of ['diagnostic','hidden'])for(const w of windows)for(const v of ['base','test']){
   const o=recording[k].models[v].out[w],g=o.by['mode/triple'],t=o.z.triple
   tr.push([title[k],w,v==='test'?'Export':'Frozen',g.n,...flat.map(j=>fraction(g.tp[j],g.reference[j])),t.notes,t.common,t.above,t.matched,t.shared])
 }
 report.table(['Panel','ms','Method','Tagged clips','Tagged kick','Tagged snare','Tagged cymbal','True groups','Common proposal','All pass on one proposal','Complete','Same tick'],tr)
 report.text('The 540 panel labels 90 clips by trial type. Only three time neighborhoods actually contain all three drum families. In contrast all 72 tagged triples in the 1,080 panel have a kick, snare and cymbal. A complete triple can match on several nearby proposals. Same tick requires the identical timestamp for all three matches.')
}
if(recording['stress-fresh']&&recording['stress-replica']){
 report.text('## Quiet hits on the repeat panels')
 report.text('The one-hit gain on the repeated development kit did not transfer to the earlier reserve kits. The brush group instead lost one quiet contact. The two earlier kits here are separate from the newly tested DRS and Muldjord sessions.')
 const q=[]
 for(const k of ['stress-replica','stress-fresh'])for(const [g,r] of Object.entries(recording[k].models.base.out[50].by)){
    if(g!=='all'&&!g.startsWith('kit/'))continue
    if(g.startsWith('kit/')&&k==='stress-replica')continue
    const t=recording[k].models.test.out[50].by[g]
    const fp=(v,key)=>sum(v[key])
    const f=(a,b)=>display(a,b)
    q.push([title[k],g==='all'?'All':g==='kit/brush'?'Brush':'Kit',r.n,r.weak,f(r.found,t.found),f(pct(r.found/r.weak),pct(t.found/t.weak)),
      f(fp(r,'empty'),fp(t,'empty')),f(fp(r,'active'),fp(t,'active')),flat.map(j=>t.active[j]-r.active[j]).join(' / ')])
 }
 report.table(['Panel','Kit','Clips','Soft strikes','Found','Recall','Drumless FP','Active FP','Active FP change K / S / C'],q)
 report.text('The panel with 120 short string clips retained its total of 217 false calls. Two new false kicks replaced two others at ±50 ms. These are independent of the [75 full recordings](VETO.md).')
}
if(recording['wire-blind']){
 const wire=recording['wire-blind'],measures=[]
 const outcomes=[[...meta,'condition','backgrounds','direct','false_without','false_without_pct',
   'soft','soft_pct','scaled','scaled_pct','soft_controlled','soft_controlled_pct','scaled_controlled','scaled_controlled_pct',
   'soft_only','scaled_only','both','kick_n','snare_fp_by_kick','snare_fp_by_kick_pct','snare_fp_all']]
 const namesBy={all:'All',kick:'Kick',joint:'Joint',wash:'Cymbal tail',after:'After kick',separate:'Separated',noKit:'No kit'}
 for(const w of windows)for(const [i,name] of variants.entries()){
   const link=wire.models[name].out[w].coupling
   for(const [condition,t] of Object.entries(link)){
      outcomes.push(['wire-blind',w,names[i],condition,t.trials,t.direct,...['wrong','soft','scaled','softClean','scaledClean'].flatMap(k=>[t[k],pct(t[k]/t.direct)]),
          t.softOnly,t.scaledOnly,t.both,t.wireKicks,t.buzz,pct(t.buzz/t.wireKicks),t.extra])
      if(w===50&&name==='test'&&Object.hasOwn(namesBy,condition)){
          const before=wire.models.base.out[w].coupling[condition]
          const fmt=(f,n='direct')=>display(fraction(before[f],before[n]),fraction(t[f],t[n]))
          measures.push([namesBy[condition],fmt('soft'),fmt('scaled'),fmt('softClean'),fmt('scaledClean'),fmt('wrong'),fmt('buzz','wireKicks')])
      }
   }
 }
 csv('transfer-wire',outcomes)
 report.text('## Snare-wire interference')
 report.text('Each of the 144 backgrounds has three renders. One omits the added snare, one includes a soft recorded strike and one substitutes a peak-matched louder strike. A controlled hit only counts if the detector was quiet at that instant in the first version. Extra snares near kicks indicate a timing association. Their acoustic cause remains uncertain.')
 report.table(['Background','Real soft','Scaled loud','Controlled soft','Controlled scaled','False without strike','Extra snare near kick'],measures)
 report.text('The one additional controlled soft hit is accompanied by one more false snare near a kick. Across all clips in this panel, extra calls fell by 16. The overall reduction does not extend to every condition. [All 144 matched triplets by condition, source and window](transfer-wire.csv)')
}
report.text('## Reading the numbers')
report.text('A false call is a detection left after class-specific one-to-one matching of the full clip. FP changes compare unmatched calls of the same family within the same tolerance. A changed timestamp inside that window may remain paired. A gained or lost hit compares the reference match, independently of false alarms. A dash marks recall and F1 when a panel has no positive labels. Durations use seconds and rates use false calls per minute.')
report.text('Uncertainty uses 5,000 paired resamples of whole clusters, preserving matched backgrounds. Confidence intervals are conditional on the sound sources. Clips with the same sound libraries are not independent recordings. Test panels with distinct class distributions stay separate. Input timestamps lying exactly on the grid, a common candidate within tolerance, and a common matched output are separate measures. The historical 1,080 target uses mode/triple in the subgroup file, not every three-way coincidence.')
report.text('All files are anonymous. Frozen and Export are the official comparison. Float correction changes only the additional weights. The original prediction path and calls are checked against saved records for every historical panel. The latest status is based on sealed scores only.')
report.text('[Panels, timings and class rates](transfer-panels.csv) · [Paired uncertainty](transfer-deltas.csv) · [All class changes](transfer-changes.csv) · [Per clip](transfer-clips.csv) · [Quantization differences](transfer-quantization.csv)')
report.text('[Where hits were lost](transfer-causes.csv) · [Candidate capacity](transfer-capacity.csv) · [Three-way contacts](transfer-triples.csv) · [Groups](transfer-groups.csv) · [Recall slices](transfer-subsets.csv) · [Quiet and concurrent hits in each group](transfer-overlaps.csv) · [Machine-readable results](transfer.json.gz)')
report.write('scores/TESTS')
