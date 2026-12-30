/** Consolidate sealed, post-lock results, omitting audio, paths, feature
 * streams, recording names and private ledgers. Reproduce protections at
 * the original precision. Keep losses at the per-class and case level. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {unseal,seal,sha} from '../inputs.mjs'
import {held} from './nomination.mjs'
import {groups} from './evidence.mjs'
import {lookup} from './confirm.mjs'
const sum=a=>a.reduce((p,n)=>p+n,0)
const mapping={old:'original game head',reference:'frozen 4168-byte parameter control',preview:'earlier drum preview',next:'sealed challenger'}
const labels=['kick','snare','cymbal']
const methods=['old','reference','next']
export function indicators(x){
 const y=sum(x.reference),t=sum(x.tp),n=sum(x.calls)
 const activeSeconds=x.seconds-x.emptySeconds
 const minute=(v,sec)=>sec>0?60*v/sec:null
 const tp=x.tp
 const rate=(t,n)=>n?t/n:null
 assert.equal(sum(x.empty)+sum(x.active),n-t)
 return {trials:x.n,negative:x.negative,seconds:x.seconds,negativeSeconds:x.emptySeconds,reference:y,hits:t,calls:n,
      precision:rate(t,n),recall:rate(t,y),f1:rate(2*t,n+y),extra:n-t,extraPerMinute:minute(n-t,x.seconds),
      hitsByClass:tp,empty:sum(x.empty),emptyByClass:x.empty,emptyPerMinute:minute(sum(x.empty),x.emptySeconds),
      active:sum(x.active),activeByClass:x.active,activePerMinute:minute(sum(x.active),activeSeconds),
      weak:x.weak,found:x.found,weakRecall:rate(x.found,x.weak),
      overlapRecall:rate(sum(x.recovered),sum(x.overlap)),simultaneous:{all:x.overlap,found:x.recovered}}
}
function audit(y,g,strict){
 const stats=indicators(g.all)
 const v=y.body,t=v.total
 assert.deepEqual([stats.reference,stats.hits,stats.calls,stats.empty],[t.reference,t.hits,t.detected,v.missing.count])
 assert.equal(indicators(strict.all).hits,y.strict.body.total.hits)
 const summary={...stats,f25:y.strict.body.total.f1,weak25:strict.all.found,overlapF1:y.subsets.overlap?.total.f1??null,
      classes:v.per,macro:v.macro}
 return summary
}
function diff(t,u){
 const track={}
 for(const key of ['weakRecall','precision','recall','f1','f25','overlapF1','overlapRecall','activePerMinute','emptyPerMinute']){
   track[key]=(t[key]==null||u[key]==null)?null:t[key]-u[key]
 }
 for(const key of ['empty','active','extra','hits','found','weak25'])track[key]=t[key]-u[key]
 for(const key of ['emptyByClass','activeByClass','hitsByClass'])track[key]=t[key].map((v,i)=>v-u[key][i])
 return track
}
/** Resample trial clusters. An experimental pair/triple always travels
 * together. These intervals describe variation among cases on the same
 * instruments, not uncertainty over new instruments or performances. */
export function pairedChanges(x,y,cluster=1,reps=4000){
 assert.equal(x.length,y.length)
 assert.equal(x.length%cluster,0)
 let seed=8123601
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const rows=Array.from({length:x.length/cluster},()=>new Float64Array(9))
 for(let i=0;i<x.length;i++){
    const a=x[i],b=y[i]
    const row=rows[Math.floor(i/cluster)]
    assert.equal(a.weak,b.weak)
    assert.deepEqual(a.reference,b.reference)
    row[0]+=a.weak
    row[1]+=b.found-a.found
    row[2]+=sum(b.empty)-sum(a.empty)
    row[3]+=sum(b.active)-sum(a.active)
    row[4]+=sum(a.reference)
    row[5]+=sum(a.tp);row[6]+=sum(a.calls)
    row[7]+=sum(b.tp);row[8]+=sum(b.calls)
 }
 const weak=[],empty=[],active=[],all=[]
 for(let j=0;j<reps;j++){
    const e=new Float64Array(9)
    for(let i=0;i<rows.length;i++){
       const q=rows[Math.floor(next()*rows.length)]
       for(let k=0;k<e.length;k++)e[k]+=q[k]
    }
    if(e[0])weak.push(e[1]/e[0])
    empty.push(e[2])
    active.push(e[3])
    if(e[4])all.push(2*e[7]/(e[4]+e[8])-2*e[5]/(e[4]+e[6]))
 }
 const ci=v=>{
    v.sort((a,b)=>a-b)
    return [.025,.975].map(t=>v[Math.floor(v.length*t)]??null)
 }
 return {reps,clusters:rows.length,weak:ci(weak),empty:ci(empty),active:ci(active),all:ci(all)}
}
function summarize(block,cluster){
 const summary={},details={},basis={},delta={}
 for(const [name,v] of Object.entries(block)){
    const {by,strictGroups,wire,units,delta:_,trial,...result}=v
    summary[name]=audit(result,by,strictGroups)
    details[name]={...result,by,strictGroups,wire}
    if(units)basis[name]=units
 }
 for(const name of ['old','reference','preview'])if(summary[name]){
    const value=diff(summary.next,summary[name])
    const interval=basis[name]?pairedChanges(basis[name],basis.next,cluster):null
    delta[name]={value,interval}
 }
 return {summary,details,delta}
}
function assessed(payload,veto,dev,heldOut){
 const p=id=>heldOut[id].summary.next
 const previous=id=>heldOut[id].summary.reference
 const rows=[]
 const compare=(test,measure,actual,limit,op='>=')=>{
    assert(Number.isFinite(actual)&&Number.isFinite(limit),measure)
    assert.ok(['>=','<=','>','<'].includes(op))
    const pass=op==='>='?actual>=limit:op==='<='?actual<=limit:op==='>'?actual>limit:actual<limit
    rows.push({test,measure,actual,limit,op,pass})
 }
 const hs=p('hidden'),dg=p('diagnostic')
 compare('budget','complete',payload.bytes,10000,'<=')
 compare('development','original',payload.audit.original,.93)
 compare('development','harder',payload.audit.broad,.90)
 compare('development','kit',payload.audit.kit.f,.85)
 compare('development','kit-snare-precision',payload.audit.snare.p,.7938)
 compare('development','kit-snare-recall',payload.audit.snare.r,.75)
 const d=dev['density-check'].summary.next,m=dev['stress-dev'].summary.next
 assert.equal(m.weak,684)
 compare('development','quiet',m.weakRecall,.10)
 compare('development','drumless',m.empty,36,'<=')
 compare('development','withDrums',m.active,173,'<=')
 compare('development','dense-F',d.f1,.6573)
 compare('development','dense-recall',d.recall,.4)
 compare('development','dense-extra',d.extra,122,'<=')
 compare('development','dense-drumless',d.empty,44,'<=')
 assert.ok(Object.values(payload.audit.safety).every(Boolean))
 assert.equal(hs.trials,1080)
 assert.equal(hs.negative,432)
 compare('historical','all',hs.f1,.7862)
 compare('historical','overlap',hs.overlapF1,.7894)
 compare('historical','empty',hs.empty,29,'<=')
 compare('historical','snare precision',hs.classes[1].precision,.7938)
 compare('historical','snare recall',hs.classes[1].recall,.75)
 assert.equal(dg.trials,540)
 assert.equal(dg.negative,233)
 compare('diagnostic','all',dg.f1,.6562)
 compare('diagnostic','empty',dg.empty,53,'<=')
 for(const [id,n] of [['quartet',118],['net',196],['all',314]])compare('veto',id,veto.groups[id].result.next.count,n,'<=')
 const fresh='stress-fresh'
 compare('unseen', 'weak',p(fresh).found,previous(fresh).found,'>')
 compare('unseen', 'mixture F',p(fresh).f1,previous(fresh).f1,'>')
 compare('unseen', 'empty',p(fresh).empty,previous(fresh).empty,'<=')
 compare('unseen', 'active',p(fresh).active,previous(fresh).active,'<=')
 compare('unseen', 'string-only',p('strings-fresh').empty,previous('strings-fresh').empty,'<=')
 return {rows,passed:rows.every(r=>r.pass),stretch:m.weakRecall>=.25}
}
function report(folder,out,dev,audits){
 const {spec,lock}=held()
 const evidence={}
 const get=key=>{
    const f=join(folder,key+'.json')
    const q=unseal(f)
    evidence[key]=sha(file(f))
    if(q.lock)assert.equal(q.lock,lock)
    return q
 }
 const proof=spec.integrity.summary
 const verified=get(proof.run+'-verified')
 assert.equal(evidence[proof.run+'-verified'],proof.verified)
 const controls=get('previous-dev')
 const predictions=get(proof.run+'-predictions')
 assert.equal(verified.observed,evidence[proof.run+'-predictions'])
 const current=predictions.observed[spec.key]
 const original=spec.key.slice(0,-5)
 const tally=get(dev),validation={}
 assert.equal(tally.records['previous-dev'],evidence['previous-dev'])
 const source=Object.keys(tally.records).find(k=>k.endsWith('-predictions')&&get(k).observed[original])
 assert.equal(evidence[source],tally.records[source])
 assert.deepEqual(get(source).observed[original],current)
 for(const [id,table] of Object.entries(tally.tables)){
   const selection=table.aggregate
   const raw=lookup(folder,id)
   const profile=unseal(raw+'.json'),labels=unseal(raw+'-target.json')
   assert.equal(sha(file(raw+'-target.json')),table.target)
   assert.equal(table.target,spec.measured.sets[id].target)
   const tags=labels.labels.map((v,i)=>({...v,duration:profile.rows[i].duration}))
   const block={}
   for(const name of Object.keys(mapping)){
       const events=name==='next'?current.events:controls.events[name]
       const measure=selection[name==='next'?original:name]
       block[name]={...measure}
       if(['stress-dev','density-check','select','wire-dev'].includes(id)){
          block[name].units=groups(tags,events[id]).units
       }
   }
   const cluster={'stress-dev':2,'wire-dev':3,'contrast-dev':2}[id]??1
   validation[id]=summarize(block,cluster)
 }
 const heldOut={}
 for(const file of audits){
    const paired=get(file+'-score'),labels=get(file)
    assert.equal(paired.forecasts,evidence[file])
    for(const [id,panel] of Object.entries(paired.panels)){
        assert(!heldOut[id])
        const block={}
        for(const name of methods){
            const r=panel.results[name],a=panel.details[name]
            block[name]={...r,by:a.by,strictGroups:a.strict,wire:a.coupling,
              units:a.units,confidence:panel.calibration[name]}
        }
        const cluster={'stress-fresh':2,'stress-replica':2,'wire-blind':3}[id]??1
        heldOut[id]={...summarize(block,cluster),source:panel.truth,
                    observations:labels.panels[id].count}
    }
 }
 const veto=get('veto-score')
 const preflight=assessed(spec,veto,validation,heldOut)
 const headline={lock,id:spec.key,digest:spec.payload,bytes:spec.bytes,binary:spec.binary,code:spec.sources,independent:spec.integrity}
 const comparison={provenance:evidence,headline,methods:mapping,labels,preflight,validation,heldOut,veto}
 seal(join(folder,out+'.json'),comparison)
 for(const r of preflight.rows)console.log(r.pass?'pass':'FAIL',r.test,r.measure,r.actual,r.op,r.limit)
}
function csv(veto){
 const header=['recording','seconds',...methods.flatMap(k=>['kick','snare','cymbal','all'].map(t=>k+'_'+t)), 'change_vs_old','change_vs_reference']
 const lines=veto.rows.map(({mode,i,seconds,calls})=>{
    const name=({net:'P',quartet:'Q',schubert:'PS'})[mode]+String(i+1).padStart(2,'0')
    const actual=sum(calls.next)
    return [name,seconds.toFixed(5),...methods.flatMap(k=>[...calls[k],sum(calls[k])]),actual-sum(calls.old),actual-sum(calls.reference)]
 })
 assert.equal(lines.length,75)
 return [header,...lines].map(row=>row.join(',')).join('\n')+'\n'
}
function publish(folder,key,out){
 const record=unseal(join(folder,key+'.json'))
 const {lock}=held()
 assert.equal(record.headline.lock,lock)
 const data=JSON.stringify(record)+'\n'
 assert(!/\/workspace|\/tmp\/|\bfile:|data:audio|\.wav|\.mp3|\.ogg/.test(data))
 put(join(out,'ghost-comparison.json.gz'),gzipSync(data,{level:9}),{flag:'wx'})
 put(join(out,'ghost-veto.csv'),csv(record.veto),{flag:'wx'})
}
if(import.meta.main){
 const [mode,folder,key,...args]=process.argv.slice(2)
 if(mode==='judge')report(folder,key,args[0],args.slice(1))
 else if(mode==='export')publish(folder,key,args[0])
 else throw Error('Usage: book.mjs judge <folder> <output key> <development> <held keys...> or export <folder> <key> <report folder>')
}
