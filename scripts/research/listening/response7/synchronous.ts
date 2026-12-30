/** Treat a match to another instrument as evidence of presence only.
 * A new attack can use a neighbouring original proposal if the aligned
 * waveform places its centre closer to that time. Never adjust a T6 hit.
 */
import type {Signal,Change} from './types.ts'
import {evidence,changes} from './overlap/experiment.ts'

export type Located=Change&{lag:number}
export function localWaves(s:Signal){
   const rows=evidence(s,'phase')
   const waves=changes(s,rows,'phase')
   const index=new Map(rows.map(q=>[3*q.i+q.k,q.wave]))
   return waves.map(item=>({...item,lag:index.get(item.i*3+item.k)!.lag}))
}
export function place(s:Signal,item:Located){
   const {i,k,lag,score,reason}=item
   const goal=s.frames[i]+lag/240
   let j=i
   while(j>0&&Math.abs(goal-s.frames[j-1])<Math.abs(goal-s.frames[j]))j--
   while(j+1<s.frames.length&&Math.abs(goal-s.frames[j+1])<Math.abs(goal-s.frames[j]))j++
   return {i:j,k,score,reason}
}
/** Accept the most coherent supplemental hypothesis at any location.
 * Do not change the order or strength of existing calls, even if the
 * downstream classifier is inspected at its neighbouring thresholds. */
export function protect(s:Signal,list:Change[]){
   const out:Change[]=[],used=[0,1,2].map(()=>new Set<number>())
   for(const c of list.slice().sort((a,b)=>b.score-a.score||a.i-b.i||a.k-b.k)){
      const {k,i}=c,t=s.frames[i]
      if(used[k].has(t))continue
      let clear=true
      for(let j=i;j>=0&&t-s.frames[j]<=14;j--)if(s.scores[3*j+k]>=s.cuts[k]-.010001)clear=false
      for(let j=i+1;j<s.frames.length&&s.frames[j]-t<=14;j++)if(s.scores[3*j+k]>=s.cuts[k]-.010001)clear=false
      if(!clear)continue
      out.push(c)
      for(let d=t-14;d<=t+14;d++)used[k].add(d)
   }
   return out.sort((a,b)=>a.i-b.i||a.k-b.k)
}
export function timed(s:Signal,rows:Located[],mode:'nearest'|'short'|'within'|'same'='nearest'){
   const v:Change[]=[]
   for(const row of rows){
      if(mode==='short'&&Math.abs(row.lag)>480)continue
      const x=mode==='same'?row:place(s,row)
      if(mode==='within'&&Math.abs(s.frames[x.i]-s.frames[row.i]-row.lag/240)>2)continue
      v.push(x)
   }
   return protect(s,v)
}
export function propose(s:Signal){return timed(s,localWaves(s))}
