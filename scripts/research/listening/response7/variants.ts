/** Candidate and ablation wiring. Every experiment sees the same T6
 * predictions. No branch is allowed to supply training labels to another. */
import type {Signal,Change} from './types.ts'
import {compare as bass} from './bass/experiment.ts'
import {observe,decide} from './snare/experiment.ts'
import {evidence,changes} from './overlap/experiment.ts'
import {decisions,inspect} from './counterpart.ts'
export type Recheck=(left:Float32Array,right?:Float32Array)=>Signal
export type Bank=Record<string,Change[]>
export const branches=['bassDirect','bassSubtract','bassPositive','snareWave','snareCheck',
  'overlapWave','overlapSpectrum','overlap','overlapRate','phaseHalf','phasePair','phaseStrong'] as const
export const combinations=['preferred','union','agreement','verified','independent','limited'] as const
type Recipe=typeof combinations[number]
type Entry={source:string;c:Change}
const family=(name:string)=>name.startsWith('overlap')?'overlap':name.startsWith('bass')?'bass':name.startsWith('phase')?'phase':'snare'
// A common identity veto prevents any accepted event moving to another
// proposal, including when scores are near the ±0.01 cutoff perturbations.
export function protectedSites(s:Signal){
   const flags=new Uint8Array(s.scores.length)
   for(let i=0;i<s.frames.length;i++)for(let k=0;k<3;k++){
      if(s.scores[3*i+k]<s.cuts[k]-.010001)continue
      const t=s.frames[i],gap=k===0?14:k===1?8:6
      for(let j=i;j>=0&&t-s.frames[j]<=gap;j--)flags[3*j+k]=1
      for(let j=i+1;j<s.frames.length&&s.frames[j]-t<=gap;j++)flags[3*j+k]=1
   }
   return flags
}
export function collect(s:Signal,rescore:Recheck,measure?:(id:string,n:number)=>void):Bank{
   const b:Bank={}
   function step<T>(key:string,f:()=>T){
      const start=performance.now()
      const v=f()
      measure?.(key,performance.now()-start)
      return v
   }
   b.bassDirect=step('bassDirect',()=>bass(s,'direct'))
   b.bassSubtract=step('bassSubtract',()=>bass(s,'full'))
   b.bassPositive=b.bassSubtract.filter(x=>x.score>s.scores[3*x.i+x.k])
   const v=step('snareCheck',()=>observe(s,rescore))
   b.snareWave=decide(s,v,'no-rescore')
   b.snareCheck=decide(s,v)
   const z=step('overlap',()=>evidence(s))
   b.overlapWave=changes(s,z,'phase')
   b.overlapSpectrum=changes(s,z,'spectral')
   b.overlap=changes(s,z)
   b.overlapRate=step('overlapRate',()=>changes(s,evidence(s,'rate'),'rate'))
   const p=step('phaseHalf',()=>inspect(s,true,true))
   b.phaseHalf=decisions(s,p,'half')
   b.phasePair=decisions(s,p,'quorum')
   b.phaseStrong=decisions(s,p,'strong')
   return b
}
export function merge(s:Signal,b:Bank,how:Recipe,protectedAt=protectedSites(s)){
   const list:Entry[]=[]
   const ordinary=['bassDirect','snareCheck','overlap','phasePair']
   const sources=how==='preferred'?ordinary.slice(0,3):ordinary
   for(const name of sources)for(const c of b[name]){
      if(protectedAt[3*c.i+c.k]||c.score<=s.cuts[c.k])continue
      if(how==='preferred'&&name==='overlap'&&c.k!==2)continue
      list.push({source:family(name),c})
   }
   list.sort((a,b)=>a.c.k-b.c.k||a.c.i-b.c.i)
   const approved=[]
   for(let n=0;n<list.length;n++){
      const {source,c}=list[n]
      const {i,k}=c,t=s.frames[i],q=s.scores[i*3+k]/s.cuts[k]
      let supported=false
      for(let j=n-1;j>=0&&list[j].c.k===k&&t-s.frames[list[j].c.i]<=2;j--){
         if(list[j].source!==source)supported=true
      }
      for(let j=n+1;j<list.length&&list[j].c.k===k&&s.frames[list[j].c.i]-t<=2;j++){
         if(list[j].source!==source)supported=true
      }
      if(how==='agreement'&&!supported)continue
      if(how==='verified'&&!supported&&source!=='snare')continue
      if(how==='independent'&&!supported&&q<.5)continue
      if(how==='limited'&&!supported&&!(source==='snare'||(source==='phase'&&q>=.5)))continue
      approved.push({supported,c})
   }
   const out:Change[]=[],taken=[new Set<number>(),new Set<number>(),new Set<number>()]
   for(const {c} of approved.sort((a,b)=>Number(b.supported)-Number(a.supported)||b.c.score-a.c.score||a.c.i-b.c.i)){
      const t=s.frames[c.i],k=c.k
      if(taken[k].has(t))continue
      out.push(c)
      for(let v=t-14;v<=t+14;v++)taken[k].add(v)
   }
   return out.sort((a,b)=>a.i-b.i||a.k-b.k)
}
export function extended(s:Signal,b:Bank){
   const out:Bank={...b}
   const blocked=protectedSites(s)
   for(const name of combinations)out[name]=merge(s,b,name,blocked)
   return out
}
