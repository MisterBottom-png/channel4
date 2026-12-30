/** Measure a repeat as a prediction task. Only the earlier passage can
 * supply the controls for the later one. Everything here uses the actual
 * 120 Hz integrated validation trace. There is no tempo snapping. Links
 * are detected relationships and carry no independent ground truth. */
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from './inputs.mjs'
import {pair,pool,ratio,mean,quantile,report} from './metrics.mjs'

const measures=['crests','press','release','early','loose','landing']
const select=(a,start,end)=>a.filter(t=>t>=start&&t<end)
const close=(a,b,length)=>Math.abs(a-b)<length-.0001
const within=(t,a,b)=>a<=t&&t<b
const support=q=>q.support*q.similarity
function contrasts(r){
 const active=[],reject={weak:0,short:0,overlap:0,unpaired:0}
 for(const q of [...r.links].sort((a,b)=>support(b)-support(a))){
   if(q.support<.58||support(q)<.42){reject.weak++;continue}
   const duration=Math.min(r.duration-q.start,(q.end-q.start)*q.aligned,(q.priorEnd-q.prior)*q.stretch)
   const length=duration/q.stretch
   if(duration<4||q.prior<0||q.prior+length>q.start+.01){reject.short++;continue}
   if(active.some(w=>w.start<q.start+duration&&w.start+w.duration>q.start)){reject.overlap++;continue}
   const near=r.phrases.filter(t=>t+length<=q.start&&!close(t,q.prior,length)&&
     !r.links.some(w=>w.support>=.58&&(within(t,w.prior-.25,w.priorEnd)&&within(q.start,w.start-.25,w.end)||
       within(t,w.start-.25,w.end)&&within(q.prior,w.prior-.25,w.priorEnd))))
   // Data independent choice among earlier eligible phrases. Match
   // duration by construction, never choose by shape or timing score.
   const other=near.length?near[Math.floor(near.length/2)]:null
   if(other==null)reject.unpaired++
   active.push({start:q.start,prior:q.prior,duration,length,stretch:q.stretch,other})
 }
 return {active,reject}
}
function shape(peaks,t){
 const i=peaks.findLastIndex(w=>w.start<=t)
 const w=peaks[Math.max(0,i)]
 const f=Math.min(1,Math.max(0,(t-w.start)/(w.end-w.start)))
 const down=f<w.split
 const phase=down?f/w.split:(f-w.split)/(1-w.split)
 const q=down?w.downCurve:w.upCurve
 const m=phase+q*phase*(1-phase)
 // Normalize height on each face. Compare both slope and direction.
 return [.5+(down?.5:-.5)*Math.cos(m*Math.PI),
  (down?-1:1)*Math.sin(m*Math.PI)*(1+q*(1-2*phase))]
}
function transfer(r,q,t){
 const a=q.start,b=a+q.duration
 const score=(times,tol)=>{
   const earlier=select(times,t,t+q.length)
   return pair(select(times,a,b),earlier.map(x=>a+(x-t)*q.stretch),tol)
 }
 const release=r.releases.map(v=>v.input)
 const outcomes={crests:score(r.passes,.15),press:score(r.holds.map(v=>v.start),.15),
    release:score(release,.15),early:score(release,.07),loose:score(release,.30),
    landing:score(r.contacts.map(v=>v.time),.15)}
 let error=0,direction=0
 for(let k=0;k<64;k++){
   const x=(k+.5)/64
   const [u,p]=shape(r.peaks,t+x*q.length),[v,z]=shape(r.peaks,a+x*q.duration)
   error+=Math.abs(u-v)
   direction+=+(p*z>0)
 }
 return {...outcomes,error:error/64,direction:direction/64}
}
function combined(items){
 const metrics=Object.fromEntries(measures.map(k=>[k,report(pool(items.map(i=>i[k])))]))
 return {...metrics,count:items.length,profileMAE:mean(items.map(i=>i.error)),direction:mean(items.map(i=>i.direction))}
}
const nTiming=[.03,.07,.15]
function accent(tests,heard){
 const events=heard.events.filter(e=>e.source==='transients'&&['impact','strike'].includes(e.basis)&&e.reliability>=.51&&e.attack>=.13&&e.uncertainty<=.18)
 const peaks=events.map(e=>e.peak).sort((a,b)=>a-b)
 const top=events.filter(e=>e.salience>=.65).map(e=>e.peak).sort((a,b)=>a-b)
 const moments={beat:tests.releases.filter(d=>d.beat!=null),actual:tests.releases.filter(d=>d.valley!=null)}
 const actions={release:tests.releases.map(q=>q.input),valley:moments.actual.map(q=>q.valley),crest:tests.passes.filter(t=>t>0)}
 const matches={}
 for(const [key,ts] of Object.entries(actions))for(const [id,p] of [['all',peaks],['high',top]])
   matches[key+'-'+id]=nTiming.map(t=>pair(p,ts,t))
 return {beat:moments.beat.map(d=>d.input-d.beat),judgment:moments.beat.map(d=>d.beatOffset),
    valley:moments.actual.map(d=>d.offset),matches,all:tests.releases.length}
}
function distribution(s){
 const x=s.map(Math.abs)
 return {n:x.length,hits:nTiming.map(w=>x.filter(v=>v<=w).length),bias:quantile(s),mad:quantile(x),mae:mean(x),p95:x.length>=20?quantile(x,.95):null}
}
function summarize(rows){
 const all=rows.flatMap(r=>r.linked),matched=all.filter(a=>a.comparison)
 const total=k=>rows.reduce((s,v)=>s+v[k],0)
 const seconds=total('duration')
 const results={count:rows.length,seconds,presses:total('presses'),inputsPerMin:ratio(total('presses')*60,seconds),
  releases:total('count'),crests:total('crests'),launches:total('launches'),suppressed:total('suppressed'),
  failures:total('failures'),retries:total('retries'),smoothed:total('smooth'),fallback:total('fallback'),
  echoes:total('echoes'),links:combined(all.map(v=>v.transfer)),matched:combined(matched.map(v=>v.transfer)),
  unrelated:combined(matched.map(v=>v.comparison)),matches:{}}
 for(const key of ['beat','judgment','valley'])results[key]=distribution(rows.flatMap(r=>r.onset?.[key]??[]))
 const valid=rows.filter(v=>v.onset)
 if(valid.length)for(const key of Object.keys(valid[0].onset.matches)){
    results.matches[key]=nTiming.map((_,i)=>report(pool(valid.map(r=>r.onset.matches[key][i]))))
 }
 return results
}
export function diagnose(rows,reference){
 assert.equal(rows.length,reference.length)
 const by=rows.map((r,i)=>{
   const ref=reference[i]
   assert.equal(r.id,ref.id)
   assert.equal(r.digest,ref.digest)
   const {active,reject}=contrasts(ref)
   const linked=r.failed?[]:active.map(p=>({p,transfer:transfer(r,p,p.prior),comparison:p.other==null?null:transfer(r,p,p.other)}))
   return {id:r.id,set:r.set,duration:r.duration,failures:+!!r.failed,retries:+(r.attempts>1),
     smooth:+(r.smoothing>0),echoes:r.peaks?.filter(w=>w.echo!=null).length??0,fallback:+!!r.fallback,
     count:r.releases?.length??0,presses:r.holds?.length??0,launches:r.launches?.length??0,crests:r.crests?.length??0,
     suppressed:r.suppressed?.length??0,onset:r.failed?undefined:accent(r,ref),linked,reject}
 })
 return {all:summarize(by),groups:Object.fromEntries([...new Set(by.map(r=>r.set))].map(k=>[k,summarize(by.filter(v=>v.set===k))])),by}
}
if(import.meta.main){
 const [dest,reference,...entries]=process.argv.slice(2)
 const ref=unseal(reference)
 const result={}
 for(const path of entries){
   const {predictions}=unseal(path),id=path.split('/').pop().split('.')[0]
   const {all:a,groups,by}=diagnose(predictions,ref.predictions)
   result[id]={predictions:sha(file(path)),all:a,groups,by}
   const show=v=>v==null?'-':+v.toFixed(4)
   console.log(id,a.releases,a.judgment.hits,a.matched.count,a.echoes,
      ...[a.links,a.matched,a.unrelated].map(j=>[j.profileMAE,j.direction,j.release.f1,j.crests.f1].map(show)),
      a.matches['release-all'].map(m=>m.hits),a.matches['release-high'].map(m=>m.hits))
 }
 seal(dest,{reference:sha(file(reference)),source:sha(file(new URL(import.meta.url))),nTiming,result})
}
