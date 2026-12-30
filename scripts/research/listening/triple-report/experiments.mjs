/** Selection log for the fixed training and development studies only.
 * Deliberately never read a transfer file, recording or test result here.
 */
import {strict as assert} from 'node:assert'
import {readdirSync} from 'node:fs'
import {spec,root,hash,take,frozen,labels,flat,windows,pct,num,rows,sum,lines,columns,both,csv,triples,additions,addHeader,zip} from './tables.mjs'
const sel=frozen(spec.selection),control=frozen('prior-dev-results')
const chosen=sel.chosen[spec.selected]
const header=['timing','guard','selected_low','joint_head','potential_tuples','record_inspections','k_index','s_index','c_index',
    'triple_k','triple_s','triple_c','minimum_pct','k_controlled','s_controlled','c_controlled','controlled_min_pct','broader_min_pct',
    'tp','fp','quiet','quiet_pct','bass_fp',...windows.flatMap(d=>['complete','shared','controlled','synchronous_complete','synchronous_shared','synchronous_k','synchronous_s','synchronous_c'].map(s=>s+'_'+d))]
const results=[header],file=rows()
const index=[['name','family','in_final_pool','inputs','hidden','outputs','rows','comparisons','weights_and_calibration_bytes','training_objective','head_sha256']]
const winners=[['name','policy','class','window_ms','prior_list','checked','passed','max_recall_count','max_recall_pct','max_controlled','max_controlled_pct',
 'min_absent_false','max_pooled_hits','fewest_pooled_false','min_bass_fp','max_quiet','max_quiet_pct','table_sha256']]
const prep=new Set(Object.keys(sel.sources).map(t=>t.split('/')[0]))
const earlier=readdirSync(root).filter(t=>t.endsWith('-head.json')).map(t=>t.slice(0,-10)).sort()
const byPool={earlier:[0,0],final:[0,0]}
for(const name of earlier){
    const t=take(name+'-head'),o=t.config
    assert.equal(t.lock,spec.lock)
    assert.equal(t.name,name)
    const active=prep.has(name),upper=o.outputs.length===2
    byPool[active?'final':'earlier'][+upper]++
    index.push([name,upper?'Snare + cymbal':'Kick',+active,o.columns.length,o.width,o.outputs.length,t.rows,t.paired,t.bytes,t.loss,hash(name+'-head')])
}
assert.deepEqual(byPool.final,[56,34])
let retained=0
for(const [id,digest] of Object.entries(sel.sources)){
   const [name,policy]=id.split('/'),key=name+'-'+policy
   assert.equal(hash(key),digest)
   const obj=take(key)
   assert.equal(obj.model,hash(name+'-head'))
   assert.equal(obj.verify,hash('prior-dev-results'))
   for(const [family,r] of Object.entries(obj.candidates)){
     const k=Number(family)
     assert.equal(r.points.length,r.eligible)
     retained+=r.eligible
     for(const w of windows){
       const arms=w===50?r.points.map(t=>t[0]):r.strict
       assert.equal(arms.length,r.eligible)
       const min=f=>Math.min(...arms.map(f)),max=f=>Math.max(...arms.map(f))
       const tr=col=>max(t=>t[10][col]+t[11][col])
       const guarded=tr(8),best=tr(6)
       const mk=min(t=>t[10][7]+t[11][7])
       const ghost=max(t=>t[6][4])
       winners.push([name,policy,labels[k],w,r.before,r.checked,r.eligible,best,pct(best/384),
         guarded,pct(guarded/384),mk,max(t=>sum(t,v=>v[2])),min(t=>sum(t,v=>v[1]-v[2])),
         k===0?min(t=>t[6][9]):'',k===1?ghost:'',k===1?pct(ghost/684):'',digest])
     }
   }
}
csv('fits',index)
csv('screen',winners)
const timing=[]
for(const [mode,bank] of Object.entries(sel.reports)){
   for(const [name,q] of Object.entries(bank))for(const [j,g] of ['open','protected'].entries()){
      const a=q[g],b=a.stats
      assert.equal(a.banks[1].split('/')[0],name)
      const x=b.map(t=>t[0]),y=b.map(t=>t[1]),r=a.rank
      assert.equal(Math.min(...x),r[0])
      assert.equal(Math.min(...y),r[1])
      assert.equal(sum(b,t=>t[3]),r[9]);assert.equal(sum(b,t=>t[4]),-r[7])
      results.push([mode,g,...a.banks,q.potential,q.tested[j],...a.decision,...x,pct(r[0]/384),...y,pct(r[1]/384),pct(r[3]),
        r[9],-r[7],r[10],pct(r[10]/684),-r[8],...a.clock.flat()])
      if(JSON.stringify(a)===JSON.stringify((g==='open'?sel.compare:sel.summary)[mode])){
        const v=a.clock[0]
        timing.push([mode,g,a.banks[1].split('/')[0],x.join(' / '),v.slice(0,3).join(' / '),v.slice(3,5).join(' / '),r[9],-r[7],-r[8]])
      }
   }
}
assert.equal(timing.length,Object.keys(sel.reports).length*2)
csv('combinations',results)
const replays=[['round','arm','window_ms','bytes','sha256','primary_safety_27','strict_nominal_27','impl_threshold_disagreements','impl_max_error',
  ...columns,'quiet','quiet_pct','bass_fp','stress_empty','stress_active','dense_pct','dense_fp','original_pct','harder_pct','kit_pct',
  'new_fp','removed_fp','gains','losses','class_panel_tp_deficits','class_panel_empty_fp_increases','class_panel_active_fp_increases',...addHeader]]
const attempts=['exp1','exp4','exp6','interlock1','care1','care2','guarded1','cxProof','sxProof','broadLab','concertB',spec.tag]
const display=[]
for(const run of attempts){
 const book=take(run+'-analysis')
 assert.equal(book.lock,spec.lock)
 for(const [name,a] of Object.entries(book.models)){
   const q=a.audit.q
   if(run===spec.tag)assert.equal(a.digest,spec.digest)
   for(const w of windows){
     const {r,total}=both(a.sets,w)
     const t=triples(r.filter(v=>v.extra).map(v=>v.extra.triple))
     if(w===50)assert.deepEqual(a.pooled,t)
     const breakdown=Object.values(a.traced).flatMap(u=>u[w].changes)
     const counts=['new','removed','gained','lost'].map(f=>sum(breakdown,t=>t[f]))
     const deficits=[0,0,0]
     for(const [k,s] of Object.entries(a.sets)){
       const before=control.sets[k]
       assert.equal(s.target,before.target)
       const aa=before.details[w].body,bb=s.details[w].body
       for(const j of flat){
         const u=aa.per[j],v=bb.per[j],bad=bb.missing.byClass[j]-aa.missing.byClass[j]
         deficits[0]+=Math.max(0,u.hits-v.hits)
         deficits[1]+=Math.max(0,bad)
         deficits[2]+=Math.max(0,v.extra-u.extra-bad)
       }
     }
     const dense=r[3].body.total,stress=r[6].body,weak=r[6].recalls.ghost.matched[1]
     const first=[0,1].map(i=>pct(sum(r[i].body.per,u=>u.f1)/3))
     const kit=r[2].body.total
     if(w===50){assert.equal(pct(q.original),first[0]);assert.equal(pct(q.broad),first[1]);assert.equal(kit.hits,q.kit.t)}
     replays.push([run,name,w,a.bytes,a.digest,a.registered,a.strict,a.flips,a.error,...lines(total),weak,pct(weak/684),w===50?a.audit.bass:'',
        stress.missing.count,stress.total.extra-stress.missing.count,pct(dense.f1),dense.extra,...first,pct(kit.f1),...counts,...deficits,...additions(t)])
     if(w===50)display.push([run,name,t.matched.join(' / '),[t.complete,t.same,t.causal].join(' / '),
       pct(total.f),counts.slice(2).join(' / '),counts.slice(0,2).join(' / '),weak,a.audit.bass])
   }
 }
}
csv('replays',replays)
zip('search',{lock:spec.lock,chosen,selection:hash(spec.selection),sources:sel.sources,summary:sel.summary,compare:sel.compare,reports:sel.reports})
file.text('# Detector experiments on development data')
file.text('The final search compared **'+prep.size+' fits** from a total of '+earlier.length+' saved fits in this round. The last pool included '+byPool.final[0]+' kick networks and '+byPool.final[1]+' joint snare and cymbal networks. Earlier experiments included '+byPool.earlier[0]+' other kick fits and '+byPool.earlier[1]+' other joint fits. No reserved result appears in this search. [Development comparison](../SCORES.md) · [Test scores](TESTS.md)')
file.text('## Exported trials')
file.text('All rows below replay the actual exported weights on the same 5,032 clips at ±50 ms. K, S and C use 384 full additions each. A controlled triple loses credit for any drum already falsely detected in its matching pair. Gains and losses compare reference events, while new and removed errors compare unmatched calls. Several searches can select identical bytes. Each quiet count is out of 684. Bass FP counts false kicks near bass.')
file.table(['Search','Arm','K / S / C','All / same tick / controlled','F1','Gains / losses','New / removed FP','Quiet','Bass FP'],display)
file.text('The best number of complete triples alone is not the selection rule. Compare the losses on other hits, the class and panel deficits, the two timing windows and the checks on exactly simultaneous additions in [all export replays](replays.csv). The last two searches selected the same export.')
file.text('## Timing protection')
file.text('Plain uses no extra protection. Upper applies protection to snare and cymbal, and all applies it to the three classes. Level 1 withholds upward changes to an already strong proposal. Level 2 extends that to proposals within the minimum class separation. Early applies level 2 before calibration on the prespecified subset. Open preserves class and panel safeguards. Protected additionally checks shared timestamps, complete groups, removal-controlled groups and synchronous additions at both tolerances. The synchronous column uses only the 136 exactly synchronous input triples.')
file.table(['Policy','Timing guard','Upper model','K / S / C','All / same / controlled','Sync all / same','All hits','All FP','Bass FP'],timing)
file.text('The final choice used the lowest class recall as the primary objective. A tie across methods does not imply a gain from the more complex method. These are development results after extensive search. The 282 tables contain '+retained.toLocaleString('en-US')+' retained class settings including repeated no-change options. Potential tuple counts are Cartesian products before pruning. Record inspections count improving feasible contenders considered in the search. They do not measure independent trained models.')
file.text('[All fits](fits.csv) · [Class settings](screen.csv) · [All joint comparisons](combinations.csv) · [Export replays](replays.csv) · [Machine-readable search](search.json.gz)')
file.text('In the class table, maxima and minima in different columns can come from different settings. The training objective column in fits is meaningful only within an identical definition of the loss. Weight byte counts exclude the common model, routing and text encoding. The 10,000-byte budget is checked on the actual serialized detector.')
file.write('scores/EXPERIMENTS')
console.log('Final pool',prep.size,'all saved',earlier.length,'policies',Object.keys(sel.sources).length,'retained',retained)
