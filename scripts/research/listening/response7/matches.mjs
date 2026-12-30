/** Preserve the original global matching first, then compare the identities
 * of true matches and the individual false calls instead of netting totals. */
import {strict as assert} from 'node:assert'
import {pair} from '../metrics.mjs'
const ids=[0,1,2]
const classTimes=(rows,k)=>rows.filter(r=>r[0]===k).map(t=>t[1])
export const sum=(rows,f=x=>x)=>rows.reduce((s,v)=>s+f(v),0)
export function totals(...rows){
 const out={}
 for(const r of rows)for(const k in r)out[k]=(out[k]||0)+r[k]
 return out
}
export function matches(truth,calls,seconds){
 return ids.map(k=>{
    const ref=classTimes(truth,k),seen=classTimes(calls,k)
    const best=pair(ref,seen,seconds).matches
    const hits=new Map(best.map(q=>[q.i,q.detected]))
    const used=new Set(best.map(q=>q.j))
    const extra=seen.filter((_,j)=>!used.has(j))
    assert.equal(hits.size+extra.length,seen.length)
    return {hits,ref,extra}
 })
}
export function movement(base,alt,seconds){
 let gain=0,lost=0,moved=0
 for(const [i,t] of base.hits){
    if(!alt.hits.has(i))lost++
    else if(alt.hits.get(i)!==t)moved++
 }
 for(const i of alt.hits.keys())if(!base.hits.has(i))gain++
 const shared=pair(base.extra,alt.extra,seconds).matches.length
 return {ref:base.ref.length,hits:alt.hits.size,fp:alt.extra.length,gain,lost,moved,
     introduced:alt.extra.length-shared,removed:base.extra.length-shared,retained:shared}
}
export function targetDetails(row,time,present,seconds){
 const i=row.ref.indexOf(time)
 assert.equal(present,i>=0)
 if(present)return {hit:row.hits.get(i)}
 return {false:row.extra.some(t=>Math.abs(t-time)<=seconds+1e-7)}
}
const value=f=>f==null?0:1
export function groupScore(q,methods,w){
 const tol=w/1000
 assert.equal(q.length,8)
 assert.equal(methods[0],'T6')
 const sums=Object.fromEntries(methods.map(m=>[m,ids.map(()=>({}))]))
 const hit=Object.fromEntries(methods.map(m=>[m,[]]))
 const targets=q[0].targets
 let seconds=0
 for(let mask=0;mask<8;mask++){
    const r=q[mask]
    assert.equal(r.mask,mask)
    seconds+=r.duration
    const ref=matches(r.truth,r.pred.T6,tol)
    for(const method of methods){
       const lines=method==='T6'?ref:matches(r.truth,r.pred[method],tol)
       hit[method].push(lines.map((line,k)=>targetDetails(line,targets[k].time,!!(mask&(1<<k)),tol)))
       for(const k of ids){
          const x=movement(ref[k],lines[k],tol)
          const status=!!(mask&(1<<k))
          const at=hit[method][mask][k],a=hit.T6[mask][k]
          const plus=Number(status&&(at.hit!=null)&&(a.hit==null))
          const minus=Number(status&&(at.hit==null)&&(a.hit!=null))
          sums[method][k]=totals(sums[method][k],x,{targetGain:plus,targetLost:minus,
             targetNew:Number(!status&&at.false&&!a.false),targetRemoved:Number(!status&&!at.false&&a.false)})
       }
    }
 }
 const out={}
 for(const method of methods){
   const arms=hit[method]
   const control=(list,on,k)=>!!(list[on][k].hit!=null&&!list[on^(1<<k)][k].false)
   const complete=arms[7].every(a=>a.hit!=null)
   const ticks=complete?arms[7].map(a=>Math.round(a.hit*200)):[]
   const spread=complete?Math.max(...ticks)-Math.min(...ticks):Infinity
   const trio={groups:1,complete:+complete,same:+(spread===0),adjacent:+(spread===1),
     nearby:+(spread>1&&spread<=5),loose:+(complete&&spread>5),
     confirmed:+ids.every(k=>control(arms,7,k))}
   const lines=ids.map(k=>{
       const paired=7^(1<<k)
       let recovered=0,falseResponse=0,raw=0,plus=0,minus=0
       for(let mask=0;mask<8;mask++)if(mask&(1<<k)){
          const now=control(arms,mask,k),before=control(hit.T6,mask,k)
          raw+=value(arms[mask][k].hit)
          recovered+=+now;falseResponse+=+arms[mask^(1<<k)][k].false
          plus+=+(now&&!before);minus+=+(!now&&before)
       }
       const u=sums[method][k]
       const quiet=+(k===1&&q[0].d.quiet)
       return {...u,targets:4,raw,recovered,falseResponse,plus,minus,triple:value(arms[7][k].hit),
          controlled:+control(arms,7,k),absent:+arms[paired][k].false,
          quietN:4*quiet,quietHit:quiet*raw,quietClean:quiet*recovered,
          quietThree:quiet*value(arms[7][k].hit),quietTrioN:quiet,
          contextGain:u.gain-u.targetGain,contextLost:u.lost-u.targetLost}
   })
   out[method]={lines,trio}
 }
 return {d:q[0].d,seconds,w,out}
}
export function combine(rows,name){
 const seconds=sum(rows,r=>r.seconds)
 const lines=ids.map(k=>totals(...rows.map(z=>z.out[name].lines[k])))
 const all=totals(...lines),trio=totals(...rows.map(z=>z.out[name].trio))
 assert.equal(trio.same+trio.adjacent+trio.nearby+trio.loose,trio.complete)
 return {seconds,lines,all,trio}
}
export const ratio=(n,d)=>d?n/d:null
export function metrics(s,seconds){
 return {precision:ratio(s.hits,s.hits+s.fp),recall:ratio(s.hits,s.ref),f1:ratio(2*s.hits,s.hits+s.fp+s.ref),
    fpMin:ratio(s.fp*60,seconds),response:ratio(s.recovered,s.targets),falseResponse:ratio(s.falseResponse,s.targets)}
}
/** Counts on unlabelled songs are disjoint 5 ms frames. An exact triple
 * consumes three onsets and never counts as a pair. Ringing and recurring
 * sounds cannot be called true onsets from these counts alone. */
export function coincidences(packed){
 const ticks=new Map(),types=[0,0,0]
 for(const [k,t] of packed){
    assert(ids.includes(k)&&Math.abs(200*t-Math.round(200*t))<1e-6)
    const f=Math.round(t*200)
    const mask=ticks.get(f)??0
    assert(!(mask&(1<<k)))
    types[k]++
    ticks.set(f,mask|(1<<k))
 }
 const counts=Array(8).fill(0)
 for(const m of ticks.values())counts[m]++
 const pairs=counts[3]+counts[5]+counts[6],triples=counts[7]
 const single=counts[1]+counts[2]+counts[4]
 assert.equal(single+2*pairs+3*triples,packed.length)
 // Only singleton frames participate in this supplemental near count.
 // Greedy by time, no chaining beyond the span relative to the first.
 const loose=[...ticks].filter(([,m])=>!(m&(m-1))).sort((a,b)=>a[0]-b[0])
 const near=span=>{
    let n2=0,n3=0
    const used=new Set()
    for(const [i,[at,mask]] of loose.entries()){
       if(used.has(i))continue
       let seen=mask
       for(let j=i+1;j<loose.length&&loose[j][0]-at<=span;j++)if(!used.has(j)&&!(seen&loose[j][1])){
          seen|=loose[j][1];used.add(j)
       }
       if(seen===7)n3++
       else if(seen!==mask)n2++
    }
    return {pairs:n2,triples:n3}
 }
 return {types,single,ks:counts[3],kc:counts[5],sc:counts[6],pairs,triples,adjacent:near(1),near25:near(5),near50:near(10)}
}
