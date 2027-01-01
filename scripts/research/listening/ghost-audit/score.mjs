/** Score the frozen versions at both published tolerances. No model selection. */
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {sha,unseal} from '../inputs.mjs'
import {reference} from '../response7/development.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {summary} from '../quiet/measures.mjs'
import {held} from '../ghost/nomination.mjs'
import {panels,freeze} from './forecast.mjs'
import {quiet,index,sum,pct,delta} from './measure.mjs'
const [root,dir,privateDir,out,...keys]=process.argv.slice(2)
const {events}=reference(root)
const {spec,lock}=held()
const fromRoot=path=>file(new URL('../../../../'+path,import.meta.url))
assert.equal(sha(fromRoot('downloads/3.4-drums-preview/detector.json')),spec.payload)
const frozen=file(join(dir,'snare/frozen.json'))
assert.equal(sha(frozen),freeze)
const {models}=JSON.parse(frozen)
const arms=['live','t6','t7','strict','whole','snare']
const audit=fromRoot('reports/listening-3.4/scores/dev-quiet.csv').toString().trim().split('\n').slice(1)
const history=new Map(audit.map(s=>{const c=s.split(',');return [c.slice(0,3).join(','),+(c[6]==='matched')]}))
assert.equal(history.size,1368)
const totals=[['panel','ms','arm','clips','seconds','snare_ref','snare_calls','snare_tp','snare_fp','snare_fp_per_min','snare_P_pct','snare_R_pct','snare_F1_pct','regular_found','regular_ref','all_classes_mixed_fp','all_classes_drumless_fp']]
const recall=[['panel','slice','ms','condition','arm','quiet_n','found','recall_pct','absent_near','found_also_in_absence','found_without_absent_call','removal_recall_pct','also_exclude_regular_calls']]
const compare=[['panel','slice','ms','metric','arm','baseline','backgrounds','quiet_n','both','gained','lost','neither','delta_pp','paired_p025','paired_p975']]
const ledger=[['panel','slice','ms','condition','clip_1based','snare_1based','without_clip_1based',...arms,...arms.map(a=>a+'_absent_near')]]
const counts={'stress-dev':684,'wire-dev':1414,'contrast-dev':193,'add-dev':272,'kit-dev':268}
function controls(tags,tol){
 const pool={},hashes=new Map()
 for(const name of ['live','strict','snare']){
  const rows=JSON.parse(file(join(privateDir,'mute-'+name+'.json')))
  assert.equal(rows.length,120)
  for(const [j,{i,digest,pred}] of rows.entries()){
   assert.equal(i,j*2+1)
   if(hashes.has(i))assert.equal(hashes.get(i),digest)
   hashes.set(i,digest)
   for(const [a,ev] of Object.entries(pred)){
    const v=pool[a]??=Array(tags.length).fill(null)
    assert.equal(v[i],null)
    v[i]=ev
   }
  }
 }
 const noWeak=tags.map(t=>({truth:t.actors.filter(a=>a.kind<3&&!a.weak).map(a=>[a.kind,a.time])}))
 return Object.fromEntries(arms.map(a=>[a,index(noWeak,pool[a].map((p,i)=>{
  if(i%2)assert(Array.isArray(p))
  return p??[]
 }),tol)]))
}
for(const key of keys.length?keys:panels){
 assert(panels.includes(key))
 const ref=events.sets[key]
 const {tags,target}=annotated(root,key,ref)
 const prior=unseal(join(root,key+'-prior.json'))
 assert.equal(prior.source,ref.source)
 assert.equal(prior.lock,lock)
 assert.equal(prior.code,sha(file(new URL('../triple/feed.mjs',import.meta.url))))
 if(spec.measured.sets[key])assert.equal(spec.measured.sets[key].target,target)
 const calls={live:prior.calls,t6:ref.rows.map(r=>r.events[1])}
 for(const arm of arms.slice(2)){
  const q=JSON.parse(file(join(privateDir,arm+'-'+key+'.json')))
  assert.deepEqual([q.arm,q.key,q.hash,q.freeze],[arm,key,models[arm].sha256,freeze])
  calls[arm]=q.calls
 }
 for(const ms of [50,25]){
  const tol=ms/1000
  const aligned=Object.fromEntries(arms.map(a=>[a,index(tags,calls[a],tol)]))
  const rows=quiet(key,tags,aligned,tol,key==='stress-dev'?controls(tags,tol):undefined)
  assert.equal(rows.length,counts[key])
  for(const r of rows){
   if(key==='stress-dev')assert.equal(r.live.hit,history.get([r.clip,r.ordinal,ms].join(',')), [r.clip,r.ordinal,ms].join(','))
   ledger.push([key,r.kind,ms,r.condition,r.clip,r.ordinal,r.control,...arms.map(a=>r[a].hit),...arms.map(a=>r[a].before)])
  }
  for(const arm of arms){
   const clips=aligned[arm],duration=sum(tags,t=>t.duration)
   const sn=sum(clips,c=>c[1].ref.length),tp=sum(clips,c=>c[1].found.size),fp=sum(clips,c=>c[1].wrong.length)
   const n=sum(rows,r=>r[arm].hit)
   const check=summary(tags,calls[arm],tol).recalls.ghost
   assert.equal(check.matched[1],n);assert.equal(check.positive[1],rows.length)
   const falseCalls=active=>clips.reduce((n,c,i)=>n+(!!tags[i].truth.length===active?sum(c,t=>t.wrong.length):0),0)
   totals.push([key,ms,arm,tags.length,duration.toFixed(3),sn,tp+fp,tp,fp,(60*fp/duration).toFixed(3),pct(tp,tp+fp),pct(tp,sn),pct(2*tp,tp+fp+sn),tp-n,sn-rows.length,falseCalls(true),falseCalls(false)])
  }
  for(const [kind,slice] of Object.entries(Object.groupBy(rows,r=>r.kind))){
   for(const [condition,part] of Object.entries({all:slice,...Object.groupBy(slice,r=>r.condition)})){
    for(const arm of arms){
     const n=sum(part,r=>r[arm].hit),b=sum(part,r=>r[arm].before),clean=sum(part,r=>r[arm].clean)
     recall.push([key,kind,ms,condition,arm,part.length,n,pct(n,part.length),b,n-clean,clean,pct(clean,part.length),sum(part,r=>r[arm].strictClean)])
    }
   }
   for(const metric of ['hit','clean'])for(const baseline of arms.slice(0,-1)){
    compare.push([key,kind,ms,metric,'snare',baseline,...delta(slice,'snare',baseline,metric)])
   }
   console.log(key,kind,ms,slice.length,arms.map(a=>sum(slice,r=>r[a].hit)).join('/'))
  }
 }
}
for(const [name,rows] of Object.entries({panels:totals,recall,paired:compare,notes:ledger})){
 assert(rows.every(r=>r.length===rows[0].length))
 save(join(out,name+'.csv'),rows.map(r=>r.join(',')).join('\n')+'\n')
}
