/** Training-source feasibility measurements only. Keep the unmatched
 * controls and preserve any movement or losses elsewhere in the recording. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {analyse,fingerprint,revise} from '../signal.mjs'
import {pair,quantile} from '../../metrics.mjs'
import {seal,sha} from '../../inputs.mjs'
import {stock,build,conditions} from './probes.mjs'
import {compare,propose} from './experiment.ts'

const modes=['t6','single','direct','integer','wide','full']
const digest=()=>Object.fromEntries(['experiment.ts','probes.mjs','study.mjs','../signal.mjs','../types.ts']
   .map(name=>[name,sha(file(new URL(name,import.meta.url)))]))
const pick=hits=>hits.filter(t=>t.kind==='impact').map(t=>t.peak)
const active=hits=>hits.filter(t=>t.kind!=='impact')
function forecast(x,timer){
 const t0=performance.now()
 const a=analyse(x)
 timer.t6.push(performance.now()-t0)
 const original=active(a.hits)
 const out={t6:{events:pick(a.hits),changes:[]}}
 for(const name of modes.slice(1)){
    const start=performance.now()
    const changes=name==='full'?propose(a.signal):compare(a.signal,name)
    timer[name].push(performance.now()-start)
    const hits=revise(a,changes)
    assert.deepEqual(active(hits),original)
    assert(changes.every(t=>t.k===0))
    out[name]={events:pick(hits),changes:changes.map(t=>t.reason)}
 }
 return out
}
function match(truth,events,tol){
 const {matches}=pair(truth,events,tol)
 const found=new Map(matches.map(m=>[m.i,m.detected]))
 const used=new Set(matches.map(m=>m.j))
 const wrong=events.filter((_,i)=>!used.has(i))
 return {found,wrong}
}
function empty(){
 return {pairs:0,correct:0,absent:0,clean:0,earned:0,displaced:0,hits:0,wrong:0,
    gained:0,lost:0,moved:0,added:0,removed:0,bass:0,proposals:{}}
}
function compareCalls(summary,clip,calls,tol){
 const {truth,target,bassTimes}=clip
 const inserted=truth.concat(target).sort((a,b)=>a-b)
 const reference=[truth,inserted]
 const baseline=calls.map((q,j)=>match(reference[j],q.t6.events,tol))
 const inside=t=>Math.abs(t-target)<=tol+1e-7
 const clean=m=>m[1].found.has(inserted.indexOf(target))&&!m[0].wrong.some(inside)
 for(const mode of modes){
    const stats=summary[mode]
    stats.pairs++
    const result=calls.map((q,j)=>match(reference[j],q[mode].events,tol))
    stats.correct+=Number(result[1].found.has(inserted.indexOf(target)))
    stats.absent+=Number(result[0].wrong.some(inside))
    stats.clean+=Number(clean(result))
    stats.earned+=Number(clean(result)&&!clean(baseline))
    stats.displaced+=Number(!clean(result)&&clean(baseline))
    for(let i=0;i<2;i++){
       const a=baseline[i],b=result[i]
       for(const reason of calls[i][mode].changes)stats.proposals[reason]=(stats.proposals[reason]??0)+1
       stats.hits+=b.found.size
       stats.wrong+=b.wrong.length
       for(const t of b.wrong)if(bassTimes.some(v=>Math.abs(t-v)<=.0500001))stats.bass++
       const unchanged=pair(a.wrong,b.wrong,tol).matches.length
       stats.removed+=a.wrong.length-unchanged
       stats.added+=b.wrong.length-unchanged
       for(const [j,t] of b.found){
          if(!a.found.has(j))stats.gained++
          else if(a.found.get(j)!==t)stats.moved++
       }
       for(const j of a.found.keys())if(!b.found.has(j))stats.lost++
    }
 }
}
const table=init=>Object.fromEntries(modes.map(name=>[name,init()]))
const summary=()=>({25:table(empty),50:table(empty)})
function print(level,s){
 console.log(level, ...modes.map(name=>{
    const v=s[name]
    return [v.correct,v.absent,v.clean,v.gained,v.lost,v.added,v.removed].join('/')
 }))
}

if(import.meta.main){
 const [lab,out,count='8',block='0']=process.argv.slice(2)
 const n=Number(count),family=Number(block)
 assert(Number.isSafeInteger(n)&&n>=1&&n<=64)
 assert(Number.isSafeInteger(family)&&family>=0)
 const sources=digest()
 const bank=stock(join(lab,'percussion','stock'))
 const results={all:summary()}
 const times=table(()=>[])
 let duration=0
 const start=performance.now()
 console.log('targets/empty/clean/gained/lost/addedFP/removedFP',modes.join(' '))
 for(const name of conditions){
    const part=results[name]=summary()
    for(let i=0;i<n;i++){
       const clip=build(bank,name,i,family)
       const pair=[clip.base,clip.added].map(x=>forecast(x,times))
       duration+=2*clip.base.length/48000
       for(const d of [25,50])for(const s of [part,results.all])compareCalls(s[d],clip,pair,d/1000)
    }
    print(name,part[50])
 }
 for(const d of [25,50])print('all '+d,results.all[d])
 const runtime={}
 for(const [key,v] of Object.entries(times)){
    const sum=v.reduce((s,n)=>s+n,0)
    runtime[key]={calls:v.length,median:quantile(v),p95:quantile(v,.95),msPerSecond:sum/duration}
 }
 const cost={duration,runtime,wallSeconds:(performance.now()-start)/1000,maxRSSKiB:process.resourceUsage().maxRSS}
 console.log(JSON.stringify(cost))
 assert.deepEqual(sources,digest())
 const record={fingerprint,sources,stock:bank.digest,split:'train',node:process.version,n,family,results,cost}
 if(out!=='-')seal(out,record)
}
