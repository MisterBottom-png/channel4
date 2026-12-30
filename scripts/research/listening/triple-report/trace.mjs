/** Attribution of the already locked decision. Read existing probability
 * streams. Do not fit, generate new predictions or change operating points.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {sha} from '../inputs.mjs'
import {batch,priors,development} from '../triple/feed.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {stages,addStats,verify,newStats} from '../triple/capacity.mjs'
import {root,frozen,lock,spec,labels,flat,windows,pct,num,rows,sum,csv,zip} from './tables.mjs'

const cache=process.argv[4]
const expected=frozen(spec.tag+'-expected').models[spec.selected]
const found=frozen(spec.tag+'-observed').observed[spec.selected]
const study=frozen(spec.tag+'-analysis').models[spec.selected]
const base=frozen('prior-dev-results')
const methods=['Frozen','Float correction','Export']
const fields=['new','removed','retained','gained','lost']
const clips=[['panel','clip_1based','window_ms','contains_drums',...labels.flatMap(k=>fields.map(f=>k.toLowerCase()+'_'+f)),...fields.map(f=>'all_'+f)]]
const attacks=[['panel','window_ms','variant','class','references','proposals','available','max_spaced','above_cut_spaced','above_cut_proposals',...stages,
 'raw_available_pct','max_spaced_pct','max_at_cut_pct','recall_pct','cutoff_rejection_share_of_misses_pct']]
const causes=[['panel','window_ms','variant','class','scope','ref',...stages,'recall_pct','cutoff_rejection_share_of_misses_pct']]
const quiet=[['clip_1based','snare_1based','window_ms','candidate_count',...['frozen','float','int8'].flatMap(s=>['top_score','passes_mask','stage','matched_offset_ms'].map(v=>s+'_'+v))]]
const groups=[['panel','window_ms','variant','groups','exact_input','exact_on_grid','common','spaced_common','above','shared_output_available','complete','same','clean',
 'common_pct','spaced_common_pct','above_pct','complete_pct','same_pct']]
const quant=[['panel','class','n_scores','crossed_up','crossed_down','changed_pct','impl_cutoff_disagreement','impl_max_abs','int8_max_abs',
  'int8_mae','cutoff','float_matched','export_matched','float_false','export_false']]
const ledger={lock,source:spec.checks,stageKeys:stages,methods,clipKeys:fields,panels:{}}
const signed=[]
const bit=k=>1<<k
function load(key,ext,hash){
   const b=readFileSync(join(cache,[spec.tag,spec.selected,key].join('-')+'.'+ext))
   assert.equal(sha(b),hash)
   return new Float64Array(b.buffer,b.byteOffset,b.byteLength/8)
}
let checks=0,impl=0
for(const key of development){
   const v=found.sets[key],b=batch(root,cache,key),{tags,target}=annotated(root,key,v)
   const {m,scores}=priors(root,cache,key,b,spec.lock)
   assert.equal(base.sets[key].target,target)
   const ex=load(key,'obs',expected[key].scores),ts=load(key,'tsobs',v.scores)
   assert.equal(ex.length,ts.length*2)
   assert.equal(ts.length,b.count*3)
   const raw=ex.subarray(ts.length),cut=found.cuts[1]
   const panel=ledger.panels[key]=[]
   const stats=windows.map(()=>methods.map(()=>newStats()))
   let i=0
   for(const {row,list} of b.cases()){
      const clock=list.map(t=>t.frame/200)
      const ref=tags[i],a=m.calls[i],rec=v.rows[i]
      const why=[]
      const times=windows.map((w,di)=>{
         const outs=[],reason=[]
         const paths=[a,rec.float,rec.events[1]].map((ev,j)=>{
           const col=[scores,raw,ts][j].subarray(3*row.offset,3*(row.offset+row.n))
           const l=[]
           const data=addStats(stats[di][j],ref,clock,col,cut,ev,w/1000,a,l)
           outs.push(data)
           reason.push(l[0].errors)
           assert.deepEqual(l[0].groups,why[0]??l[0].groups)
           why.push(l[0].groups)
           return l[0].path
         })
         const change=reason[2]
         clips.push([key,i+1,w,+!!ref.truth.length,...change.flatMap(t=>fields.map(f=>t[f])),...fields.map(f=>sum(change,t=>t[f]))])
         let u=0
         const pathsByTarget=[]
         for(const k of flat){
           const r=outs[0][k].ref
           const soft=new Set(k===1?ref.actors?.filter(t=>t.kind===1&&t.weak).map(t=>t.time):[])
           for(const [j,t] of r.entries()){
             const shift=outs.map(row=>row[k].found.has(j)?Math.round(1e6*(row[k].found.get(j)-t)):null)
             const notes=paths.map(path=>path[u])
             const available=notes[0][0]
             for(const [s,n] of notes.entries()){
                assert.equal(n[0],available)
                assert.equal(n[3]===6,shift[s]!==null)
                if(available&&n[3]>=3)assert.equal(!!(n[2]&bit(k)),n[3]>=4)
             }
             if(soft.has(t)&&key==='stress-dev'){
                quiet.push([i+1,j+1,w,available,...notes.flatMap((n,s)=>[available?num(n[1]/1e6,6):'',n[2],stages[n[3]],shift[s]===null?'':num(shift[s]/1000,3)])])
             }
             if(shift[0]!=null&&shift[2]!=null&&shift[0]!==shift[2]){
                signed.push([key,i+1,w,labels[k],j+1,shift[0]/1000,shift[2]/1000,(shift[2]-shift[0])/1000])
             }
             pathsByTarget.push([k,+soft.has(t),available,...notes.flatMap((n,s)=>[n[1],n[2],n[3],shift[s]])])
             u++
           }
         }
         assert.equal(u,ref.truth.length)
         return {contacts:pathsByTarget,errors:reason.slice(1).map(s=>s.map(p=>fields.map(t=>p[t])))}
      })
      panel.push({drums:+!!ref.truth.length,triples:why[0],times})
      i++
   }
   for(const [d,w] of windows.entries()){
     const list=stats[d]
     assert.deepEqual(list[2],study.traced[key][w])
     for(const [j,z] of list.entries()){
        verify(z)
        const lead=[key,w,methods[j]]
        const t=z.triple
        if(t.notes)groups.push([...lead,t.notes,t.exactInput,t.exactGrid,t.common,t.spacedCommon,t.above,t.active,t.matched,t.shared,t.clean,
           ...[t.common,t.spacedCommon,t.above,t.matched,t.shared].map(n=>pct(n/t.notes))])
        for(const k of flat){
           const N=z.notes[k],a=z.path[k],hits=a[6]
           if(j===0)assert.equal(hits,base.sets[key].details[w].body.per[k].hits)
           if(j===1)assert.equal(hits,study.float[key].counts[k][w===50?2:3])
           attacks.push([...lead,labels[k],N,z.proposals,z.raw[k],z.spaced[k],z.qualified[k],z.above[k],...a,...[z.raw[k],z.spaced[k],z.qualified[k],hits].map(g=>pct(g/N)),pct((a[2]+a[3])/(N-hits))])
           for(const [name,path] of [['overlap',z.overlap[k]],['triple',t.path[k]],...(k===1?[['quiet',z.weak]]:[])]){
              const n=sum(path)
              if(n)causes.push([...lead,labels[k],name,n,...path,pct(path[6]/n),pct((path[2]+path[3])/(n-path[6]))])
           }
        }
     }
   }
   for(const k of flat){
      let up=0,down=0,changed=0,max=0,error=0,mae=0
      for(let j=k;j<ts.length;j+=3){
         const x=ts[j]>=cut[k],y=raw[j]>=cut[k],z=ex[j]>=cut[k]
         if(x!==z)changed++
         if(x&&!y)up++
         if(y&&!x)down++
         max=Math.max(max,Math.abs(ts[j]-raw[j]))
         error=Math.max(error,Math.abs(ts[j]-ex[j]))
         mae+=Math.abs(ts[j]-raw[j])
      }
      checks+=b.count;impl+=changed
      const [,f,p]=stats[0]
      quant.push([key,labels[k],b.count,up,down,pct((up+down)/b.count,6),changed,error,max,b.count?mae/b.count:0,cut[k],f.path[k][6],p.path[k][6],f.unmatched[k],p.unmatched[k]])
   }
   console.log(key,b.count,v.rows.length)
}
assert.equal(checks,study.checked)
assert.equal(impl,0)
assert.equal(quiet.length,684*windows.length+1)
assert.equal(clips.length,5032*windows.length+1)
csv('dev-changes',clips)
csv('dev-flow',attacks)
csv('dev-misses',causes)
csv('dev-quiet',quiet)
csv('dev-triples',groups)
csv('dev-quantization',quant)
csv('dev-timing',[['panel','clip_1based','tolerance_ms','family','note_1based','base_ms','test_ms','change_ms'],...signed])
ledger.schema={times:windows,contacts:['class','soft','candidates',...methods.flatMap(m=>['max_score_x1e6','mask','stage','offset_us'].map(k=>m+'_'+k))],errors:['Float correction','Export']}
zip('dev-ledger',ledger)
const page=rows()
page.text('# Where the detector loses hits')
page.text('These traces cover 21,719 labelled hits across 5,032 development clips at both tolerances. The three columns in the event file are the 8,568-byte control, the full-precision correction, and its shipped-format INT8 representation in the separate 10,000-byte experiment. No song or feature vectors are included. [Development results](../SCORES.md) · [Test panels](TESTS.md)')
const q=quant.slice(1)
page.text('Comparing the independent numerical and JavaScript implementations of the INT8 correction gave '+impl+' cutoff disagreements in '+checks.toLocaleString('en-US')+' scores. In contrast, quantizing the correction moved '+sum(q,r=>r[3])+' scores above cutoff and '+sum(q,r=>r[4])+' below. The largest quantization change was '+num(Math.max(...q.map(r=>r[8])),6)+'. See [quantization by class](dev-quantization.csv).')
for(const d of windows){
   page.text('## Quiet snare contacts at ±'+d+' ms')
   const data=causes.slice(1).filter(t=>t[0]==='stress-dev'&&t[1]===d&&t[4]==='quiet')
   page.table(['Method','N','No proposal','Invalid','Below 0.1','0.1 to cut','Suppressed','Neighbor','Matched','Recall','Below cut / misses'],data.map(t=>[t[2],...t.slice(5)]))
   page.text('## All classes at ±'+d+' ms')
   const lines=[]
   for(const f of labels)for(const m of methods){
      const r=attacks.slice(1).filter(v=>v[1]===d&&v[2]===m&&v[3]===f)
      const z=i=>sum(r,t=>t[i]),n=z(4)
      lines.push([f,m,n,z(6),z(7),z(8),z(12)+z(13),z(14),z(15),z(16),pct(z(16)/n)])
   }
   page.table(['Family','Method','N','Candidate ceiling','Spaced ceiling','Above cut ceiling','Below cut','Suppressed','Neighbor','Found','Recall'],lines)
   page.text('Matched timestamps shifted on '+signed.filter(t=>t[2]===d).length+' retained contacts. Newly recovered and lost contacts are separate in the per-clip file.')
}
page.text('The one-to-one ceiling includes neighboring targets of the same family. The spaced ceiling also enforces 70, 40 and 26 ms separations for kick, snare and cymbal. The stage of a miss uses the best local proposal and can share it with another target. A remaining unmatched output inside a target window means a neighbor took the match. These local failure counts need not equal differences between ceilings.')
page.text('[All development clips](dev-changes.csv) · [Per class](dev-flow.csv) · [Overlaps and quiet contacts](dev-misses.csv) · [684 soft snares](dev-quiet.csv) · [Three-way contacts](dev-triples.csv) · [Timestamp changes](dev-timing.csv) · [All labelled contacts](dev-ledger.json.gz)')
page.text('In the quiet table, the passes mask uses bit 1 for kick, 2 for snare and 4 for cymbal. A value of 7 passes all three thresholds on that proposal. Maximum scores are rounded to six decimals after the stage decision. Matched offsets are relative to the label. In the compressed ledger, offsets are in microseconds, class order is kick, snare and cymbal, and the contacts in each clip are grouped by class and ordered by reference time.')
page.write('scores/TRACE')
