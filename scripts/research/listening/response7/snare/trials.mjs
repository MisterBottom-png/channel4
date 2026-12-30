/** Training controls only. Identities and labels are joined after inference.
 * The optional JSON includes numerical observations but no source audio.
 */
import {strict as assert} from 'node:assert'
import {writeFileSync,readFileSync} from 'node:fs'
import {sources,scene} from './fixtures.mjs'
import {observe,decide,propose} from './experiment.ts'
import {analyse,revise,fingerprint} from '../signal.mjs'
import {sha} from '../../inputs.mjs'
import {pair} from '../../metrics.mjs'
const now=()=>performance.now()
const sum=a=>a.reduce((x,y)=>x+y,0)
const modelNames=['T6','prior','raw','no-decay','no-rescore','full']
const times=events=>events.filter(v=>v.kind==='strike').map(v=>v.peak)
const eventMap=events=>events.filter(v=>v.kind!=='strike')
const quantile=(a,p)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))]
const close=(v,t,d)=>Math.abs(v-t)<=d+1e-7

function score(truth,est,d){
  const {matches}=pair(truth,est,d)
  const accepted=new Set(matches.map(t=>t.i)),used=new Set(matches.map(t=>t.j))
  const detected=truth.filter((_,i)=>accepted.has(i))
  const extra=est.filter((_,j)=>!used.has(j))
  return {detected,extra}
}
function compare(c,model,d){
  const direct=c.tests.map(t=>t.time)
  const matched={}
  const result={contacts:direct.length,detected:0,absent:0,clean:0,wire:0,
    total:0,lost:0,gained:0,extras:0,introduced:0,removed:0,shifts:0}
  const roles={}
  for(const name of ['absent','present']){
    const calls=c[name].calls
    const gt=c.labels.filter(v=>v[0]===1).map(v=>v[1])
    if(name==='present')gt.push(...direct)
    gt.sort((a,b)=>a-b)
    const base=score(gt,calls.T6,d),test=score(gt,calls[model],d)
    result.total+=test.detected.length
    result.extras+=test.extra.length
    result.lost+=base.detected.filter(t=>!test.detected.includes(t)).length
    result.gained+=test.detected.filter(t=>!base.detected.includes(t)).length
    result.shifts+=calls.T6.filter(t=>!calls[model].includes(t)).length
    const shared=pair(base.extra,test.extra,d).matches.length
    result.introduced+=test.extra.length-shared
    result.removed+=base.extra.length-shared
    if(name==='absent'){
      const kick=c.labels.filter(v=>v[0]===0).map(v=>v[1]).sort((a,b)=>a-b)
      result.wire=pair(kick,test.extra,d).matches.length
    }
    matched[name]=test
  }
  for(const {time,role} of c.tests){
    const detected=+matched.present.detected.includes(time)
    const absent=+matched.absent.extra.some(q=>close(q,time,d))
    const clean=detected*(1-absent)
    const table=roles[role]??={contacts:0,detected:0,absent:0,clean:0}
    for(const entry of [result,table]){
      entry.detected+=detected;entry.absent+=absent;entry.clean+=clean
    }
    table.contacts++
  }
  return {result,roles}
}
function summarize(list,d){
  const out={}
  function add(row,item){
    for(const [k,v] of Object.entries(item))row[k]=(row[k]??0)+v
  }
  for(const method of modelNames){
    const by={},totals={}
    for(const c of list){
      const {result,roles}=compare(c,method,d)
      add(totals,result)
      for(const k of [c.source,c.basic,c.early?'soft-anchors':'loud-only'])add(by[k]??={},result)
      for(const [k,r] of Object.entries(roles))add(by['role/'+k]??={},r)
    }
    out[method]={totals,by}
    console.log(d,method,JSON.stringify(totals))
  }
  return out
}
function forecast(x,verify){
  const start=now()
  const analysis=analyse(x)
  const {signal,hits}=analysis
  const immutable=[x,signal.pcm,signal.scores,signal.accepted,signal.frames].map(sha)
  const t0=now()
  let cost=0,passes=0
  const rescore=y=>{
    const t=now()
    const result=analyse(y).signal
    cost+=now()-t;passes++
    return result
  }
  const rows=observe(signal,rescore)
  const change=decide(signal,rows)
  const revised=revise(analysis,change)
  const t1=now()
  const raw=observe(signal,y=>analyse(y).signal,true)
  const calls={T6:times(hits)}
  const prior=rows.filter(q=>q.prior>=.25).map(r=>({i:r.at,k:1,score:.62,reason:'relaxed prior'}))
  for(const [key,candidate] of [
    ['prior',[...new Map(prior.map(c=>[c.i,c])).values()]],
    ['raw',decide(signal,raw)],['no-decay',decide(signal,rows,'no-decay')],
    ['no-rescore',decide(signal,rows,'no-rescore')],['full',change]
  ]){
    const events=revise(analysis,candidate)
    assert.deepEqual(eventMap(events),eventMap(hits))
    calls[key]=times(events)
  }
  assert.deepEqual(calls.full,times(revised))
  if(verify){
    assert.deepEqual(propose(signal,y=>analyse(y).signal),change)
    assert.deepEqual(propose(signal),decide(signal,rows,'no-rescore'))
  }
  assert.deepEqual([x,signal.pcm,signal.scores,signal.accepted,signal.frames].map(sha),immutable)
  return {calls,elapsed:{original:t0-start,full:t1-t0,extra:cost,passes},
          rows:rows.map(q=>({...q,time:signal.frames[q.at]/200}))}
}
const [lab,dest,n='12',from='0']=process.argv.slice(2)
assert(Number.isInteger(+n)&&+n>0&&+n<=96)
const stock=sources(lab)
const start=now(),list=[]
for(let i=+from;i<+from+Number(n);i++){
  const {absent,present,...labels}=scene(stock,i)
  const a=forecast(absent,false),p=forecast(present,i===+from)
  list.push({...labels,seconds:absent.length/48000,absent:a,present:p})
  const val=compare(list.at(-1),'full',.05).result
  console.log(i,labels.source,labels.basic,val.detected,val.absent,val.gained,val.introduced,
     'passes',a.elapsed.passes+p.elapsed.passes,'elapsed',Math.round(now()-start))
}
const summaries={50:summarize(list,.050),25:summarize(list,.025)}
const elapsed=list.flatMap(c=>[c.absent.elapsed,c.present.elapsed])
const timing=Object.fromEntries(['original','full','extra','passes'].map(k=>{
  const data=elapsed.map(t=>t[k])
  return [k,{sum:sum(data),median:quantile(data,.50),p95:quantile(data,.95)}]
}))
const source=Object.fromEntries(['fixtures.mjs','experiment.ts','trials.mjs','../signal.mjs'].map(k=>[k,sha(readFileSync(new URL(k,import.meta.url)))]))
const stats={seconds:2*sum(list.map(c=>c.seconds)),timing,peakKiB:process.resourceUsage().maxRSS}
console.log(JSON.stringify(stats))
writeFileSync(dest,JSON.stringify({fingerprint,source,stock:stock.digests,stats,summaries,list})+'\n',{flag:'wx',mode:0o600})
