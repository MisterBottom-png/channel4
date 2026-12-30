/** Attribution and candidate-only upper bounds. Never called by inference.
 * Pair the full track before asking whether a note was concurrent.
 * All frame and separation comparisons follow src/music/transients.ts. */
import {strict as assert} from 'node:assert'
import {pair} from '../metrics.mjs'

export const separation=[.070,.040,.026], stages=['missing','invalid','low','below','suppressed','competed','matched']
const three=fn=>[0,1,2].map(fn)
const zero=()=>three(()=>0)
const check=(x,t,d)=>Math.abs(x-t)<=d+1e-7
const hits=(items,k)=>items.filter(x=>x[0]===k).map(x=>x[1]).sort((a,b)=>a-b)
export function align(truth,calls,tolerance){
 return three(k=>{
    const ref=hits(truth,k),est=hits(calls,k)
    const result=pair(ref,est,tolerance)
    const found=new Map(result.matches.map(t=>[t.i,t.detected]))
    const used=new Set(result.matches.map(t=>t.j))
    const wrong=est.filter((_,i)=>!used.has(i))
    return {ref,est,found,wrong}
 })
}
/** Equal-tolerance intervals have ordered starts AND deadlines. A feasible
 * first pair can be replaced by the earliest possible pair without moving
 * the accepted candidate later or invalidating any later pair. Induct.
 * With same-class spacing this gives the exact cardinality for any subset
 * of proposals the score could retain. No score or label prediction is implied.
 */
export function capacity(intervals,frames,space=0){
 let last=-Infinity,j=0,n=0
 for(const [lo,hi] of intervals){
    while(j<frames.length&&(frames[j]<lo-1e-7||frames[j]-last<space))j++
    if(j===frames.length)break
    if(frames[j]<=hi+1e-7){
       last=frames[j++]
       n++
    }
 }
 return n
}
export function maximum(times,frames,d,space=0){
 return capacity(times.map(t=>[t-d,t+d]),frames,space)
}
/** Maximal disjoint ordered triples with span <=50ms. If the earliest
 * three cannot form a group, the earliest note cannot meet the latest
 * even if we advance another class. No relabelling of close pairs.
 */
export function triples(ref){
 const at=zero(),out=[]
 while(ref.every((v,k)=>at[k]<v.length)){
   const t=ref.map((v,k)=>v[at[k]])
   const first=Math.min(...t)
   if(Math.max(...t)-first<=.0500001){
     out.push(at.slice())
     for(let k=0;k<3;k++)at[k]++
   }else at[t.indexOf(first)]++
 }
 return out
}
export function newStats(){
 return {clips:0,proposals:0,above:zero(),unmatched:zero(),withoutDrums:zero(),withDrums:zero(),
    changes:three(()=>({new:0,removed:0,retained:0,gained:0,lost:0})),
    notes:zero(),raw:zero(),spaced:zero(),qualified:zero(),path:three(()=>stages.map(()=>0)),
    weak:stages.map(()=>0),overlap:three(()=>stages.map(()=>0)),
    triple:{notes:0,path:three(()=>stages.map(()=>0)),common:0,spacedCommon:0,above:0,
            matched:0,shared:0,clean:0,active:0,exactInput:0,exactGrid:0},
    tied:0,activeFrames:0,shared:0}
}
const inc=(a,k,n=1)=>a[k]+=n
function bump(v,idx,path){
 inc(v[idx],path)
}
export function addStats(target,labels,clock,score,cuts,events,tol,base,ledger){
 const {truth}=labels
 const trace=align(truth,events,tol)
 const compare=base?align(truth,base,tol):null
 const ref=trace.map(t=>t.ref)
 const gs=triples(ref)
 target.clips++
 target.proposals+=clock.length
 assert.equal(clock.length*3,score.length)
 assert(clock.every((v,i)=>!i||clock[i-1]<v))
 const groupRows=new Map()
 const bad=[]
 const present=clock.map((_,j)=>{let bits=0;for(let k=0;k<3;k++)if(score[3*j+k]>=cuts[k])bits|=1<<k;return bits})
 target.tied+=present.filter(x=>x===7).length
 const est=trace.map(u=>new Set(u.est))
 target.shared+=trace[0].est.filter(t=>est[1].has(t)&&est[2].has(t)).length
 target.activeFrames+=new Set(events.map(a=>a[1])).size
 const paths=three(()=>[])
 for(let k=0;k<3;k++){
   const {ref:times,est:out,found,wrong}=trace[k]
   const q=clock.filter((_,j)=>(present[j]>>k)&1)
   const naked=maximum(times,clock,tol)
   const spaced=maximum(times,clock,tol,separation[k])
   const above=maximum(times,q,tol,separation[k])
   assert.equal(naked,pair(times,clock,tol).matches.length)
   assert(found.size<=above&&above<=spaced&&spaced<=naked)
   assert(out.every((t,i)=>!i||t-out[i-1]>=separation[k]))
   inc(target.notes,k,times.length);inc(target.raw,k,naked);inc(target.above,k,q.length)
   inc(target.spaced,k,spaced);inc(target.qualified,k,above)
   inc(target.unmatched,k,wrong.length)
   inc(truth.length?target.withDrums:target.withoutDrums,k,wrong.length)
   if(compare){
     const u=compare[k],retained=pair(u.wrong,wrong,tol).matches.length
     const c={new:wrong.length-retained,removed:u.wrong.length-retained,retained,
       gained:[...found.keys()].filter(j=>!u.found.has(j)).length,
       lost:[...u.found.keys()].filter(j=>!found.has(j)).length}
     bad.push(c)
     for(const m of Object.keys(c))target.changes[k][m]+=c[m]
   }
   const weak=labels.actors?.filter(t=>t.kind===1&&t.weak).map(t=>t.time)??[]
   let start=0
   for(const [i,t] of times.entries()){
     let best=-1,n=0,bits=0
     while(start<clock.length&&clock[start]<t-tol-1e-7)start++
     for(let u=start;u<clock.length&&clock[u]<=t+tol+1e-7;u++){
        n++
        const p=score[u*3+k]
        if(!Number.isFinite(p)||p<0||p>1)continue
        if(best<p){best=p;bits=present[u]}
     }
     const step=found.has(i)?6:n===0?0:best<0?1:best<.1?2:best<cuts[k]?3:out.some(s=>check(s,t,tol))?5:4
     if(step===6)assert(best>=cuts[k])
     bump(target.path,k,step)
     const ghost=k===1&&weak.includes(t)
     const overlap=ref.some((v,j)=>j!==k&&v.some(x=>check(x,t,.05)))
     if(ghost)inc(target.weak,step)
     if(overlap)bump(target.overlap,k,step)
     paths[k].push(step)
     if(ledger){
        const id=k+':'+i
        // Per-event attribution without storing any source clock or feature vector.
        groupRows.set(id,[n,Math.round(1e6*best),bits,step])
     }
   }
 }
 const group=target.triple
 const spans=[]
 for(const item of gs){
   group.notes++
   const times=ref.map((v,k)=>v[item[k]])
   const first=Math.min(...times),last=Math.max(...times)
   const indices=[]
   for(let j=0;j<clock.length;j++)if(clock[j]>=last-tol-1e-7&&clock[j]<=first+tol+1e-7)indices.push(j)
   spans.push([last-tol,first+tol])
   if(first===last)group.exactInput++
   if(first===last&&clock.includes(first))group.exactGrid++
   if(indices.length)group.common++
   if(indices.some(j=>present[j]===7))group.above++
   if(indices.some(j=>est.every(v=>v.has(clock[j]))))group.active++
   const matched=item.map((n,k)=>trace[k].found.get(n))
   if(matched.every(t=>t!=null)){
      group.matched++
      if(new Set(matched).size===1)group.shared++
      if(trace.every(r=>!r.wrong.length))group.clean++
   }
   for(let k=0;k<3;k++)bump(group.path,k,paths[k][item[k]])
 }
 group.spacedCommon+=capacity(spans,clock,Math.max(...separation))
 if(ledger)ledger.push({path:[...groupRows.values()],groups:gs,errors:bad})
 return trace
}
export function verify(stats){
 for(let k=0;k<3;k++){
    const a=stats.path[k]
    assert.equal(a.reduce((n,x)=>n+x,0),stats.notes[k])
    assert.equal(stats.unmatched[k],stats.withoutDrums[k]+stats.withDrums[k])
    assert.equal(stats.triple.path[k].reduce((n,x)=>n+x,0),stats.triple.notes)
    assert(stats.notes[k]>=stats.raw[k]&&stats.raw[k]>=stats.spaced[k]&&stats.spaced[k]>=stats.qualified[k]&&stats.qualified[k]>=a[6])
 }
 return stats
}
