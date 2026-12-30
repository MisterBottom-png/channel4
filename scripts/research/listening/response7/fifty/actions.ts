/** Apply new decisions only in isolated class slots. Always inspect the
 * unchanged probabilities for all three classes, including masks and
 * potential donors. Compute corrections before running suppression. */
import type {Change,Signal} from '../types.ts'
import type {Decoder} from './decoder.ts'
import {clipped} from './decoder.ts'
import type {Observation} from './observation.ts'
import {paired} from '../paired.ts'

export function eligible(s:Signal){
   const {frames,scores,cuts}=s
   const slots=new Int8Array(scores.length)
   // +1 is an empty slot. -1 is an isolated eligible rejection.
   // A conservative time margin protects every original class conflict.
   const counts=[0,0,0]
   let left=0,right=0
   for(let i=0;i<frames.length;i++){
      while(right<frames.length&&frames[right]-frames[i]<=14){
         for(let k=0;k<3;k++)counts[k]+=Number(scores[3*right+k]>=cuts[k]-.010001)
         right++
      }
      while(left<i&&frames[i]-frames[left]>14){
         for(let k=0;k<3;k++)counts[k]-=Number(scores[3*left+k]>=cuts[k]-.010001)
         left++
      }
      for(let k=0;k<3;k++){
         if(!counts[k])slots[3*i+k]=1
         else if(counts[k]===1&&scores[3*i+k]>=cuts[k]-.010001)slots[3*i+k]=-1
      }
   }
   return slots
}
export function gate(s:Signal,i:number,k:number,g:number){
   if(!g)return true
   const at=3*i,a=(k+1)%3,b=(k+2)%3
   const x=s.scores[at+a]>=s.cuts[a],y=s.scores[at+b]>=s.cuts[b]
   if(g===1)return x||y
   if(g===2)return x&&y
   if(g===3)return x||y||s.scores[at+k]>=.02
   return s.scores[at+k]>=.1
}
export function logits(d:Decoder,a:Observation,all=false,slots=eligible(a.signal)){
   const {signal:s}=a
   const out=new Float64Array(s.scores.length)
   const row=a.reader(),values=new Float64Array(3)
   if(d.active)for(let i=0;i<s.frames.length;i++){
      let run=all
      for(let k=0;k<3&&!run;k++){
         const slot=slots[3*i+k],q=d.policy[k]
         run=slot===1?q.add&&gate(s,i,k,q.gate):slot===-1&&q.reject
      }
      if(!run)continue
      d.score(row(i),s.scores,3*i,values)
      out.set(values,3*i)
   }
   return out
}
export function propose(d:Decoder,a:Observation){
   const s=a.signal
   if(!d.wave)return []
   if(!s.pcm.length||!s.left.length)throw Error('Missing local audio')
   return paired(s).filter(q=>d.wave&(1<<q.k))
}
type Added={i:number;k:number;score:number;level:number;reason:string}
export function edits(d:Decoder,s:Signal,z:Float64Array,local:Change[],slots=eligible(s)){
   const {frames,scores,cuts}=s
   const ranking:Added[]=[],out:Change[]=[]
   if(d.active)for(let i=0;i<frames.length;i++){
      for(let k=0;k<3;k++){
         const ix=3*i+k,kind=slots[ix],q=d.policy[k]
         if(kind===1&&q.add&&gate(s,i,k,q.gate)){
            const level=z[ix]+q.up*clipped(scores[ix])
            if(!Number.isFinite(level))throw Error('Bad addition')
            if(level>q.high)ranking.push({i,k,score:Math.min(.99,cuts[k]+.04),level,reason:'upper acoustic margin'})
         }else if(kind===-1&&q.reject){
            const level=z[ix]+q.down*clipped(scores[ix])
            if(!Number.isFinite(level))throw Error('Bad rejection')
            if(level<q.low)out.push({i,k,score:0,reason:'isolated low acoustic margin'})
         }
      }
   }
   const used=[0,1,2].map(()=>new Set<number>())
   function add(c:Change){
      const t=frames[c.i]
      if(used[c.k].has(t))return
      if(slots[c.i*3+c.k]!==1)throw Error('Occupied slot')
      out.push({i:c.i,k:c.k,score:c.score,reason:c.reason})
      for(let j=t-14;j<=t+14;j++)used[c.k].add(j)
   }
   // A directly aligned example has a measured local delay. Give it
   // precedence over a neural suggestion in the same slot.
   for(const change of local)if(d.wave&(1<<change.k))add(change)
   for(const change of ranking.sort((a,b)=>b.level-a.level||a.i-b.i||a.k-b.k))add(change)
   return out.sort((a,b)=>a.i-b.i||a.k-b.k)
}
