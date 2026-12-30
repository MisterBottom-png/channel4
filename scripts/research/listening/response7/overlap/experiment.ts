/** Track-local overlap recovery. The source of a new contact must explain
 * evidence left over after accounting for the other classes. */
import type {Signal,Change} from '../types.ts'
import {observations,typical,fit} from './spectrum.ts'
import {recurrence,phase} from './wave.ts'

export type Mode='full'|'spectral'|'onePass'|'phase'|'direct'|'rate'
type Site={i:number; t:number; mask:number; blocked:number}
const classes=[0,1,2]

function sites(s:Signal){
   const points:Site[]=[],pool=classes.map(()=>[] as {i:number; t:number; rank:number}[])
   for(let i=0;i<s.frames.length;i++){
      const u=i*3,mask=s.accepted[u]+2*s.accepted[u+1]+4*s.accepted[u+2]
      if(!mask)continue
      const t=s.frames[i]
      let blocked=mask
      // Protect even above-threshold proposals that lost suppression,
      // including a one-step threshold perturbation.
      for(let j=i;j>=0&&t-s.frames[j]<=20;j--)for(const k of classes)
         if(s.scores[3*j+k]>=s.cuts[k]-.010001)blocked|=1<<k
      for(let j=i+1;j<s.frames.length&&s.frames[j]-t<=20;j++)for(const k of classes)
         if(s.scores[3*j+k]>=s.cuts[k]-.010001)blocked|=1<<k
      if(blocked!==7)points.push({i,t,mask,blocked})
      for(const k of classes)if(blocked===1<<k&&s.scores[u+k]>=.74){
         const other=Math.max(s.scores[u+(k+1)%3],s.scores[u+(k+2)%3])
         if(other<.42)pool[k].push({i,t,rank:s.scores[u+k]-.42*other})
      }
   }
   const anchors=pool.map(list=>list.sort((a,b)=>b.rank-a.rank||a.t-b.t).slice(0,12))
   return {points,anchors}
}

/** Separate measurement and decision so the training controls can
 * compare ablations without altering the detector or its input. */
export function evidence(s:Signal,mode:Mode='full'){
   const {points,anchors}=sites(s)
   if(!points.length||!anchors.some(a=>a.length>=2))return []
   const plausible=({i,blocked}:Site)=>classes.some(k=>k!==0&&!(blocked&(1<<k))&&
      anchors[k].length>=2&&s.scores[3*i+k]>(k===1?.18:.09))
   const spectrum=mode!=='phase'&&mode!=='direct'&&points.some(plausible)
   const samples=mode!=='spectral'&&mode!=='onePass'
   const read=spectrum?observations(s):null
   const banks=anchors.map(group=>read?group.map(q=>read(q.t)):[])
   const elastic=mode==='rate'
   const atoms=anchors.map((group,k)=>samples?recurrence(s,group.map(p=>p.t),elastic&&k>0):null)
   const out=[]
   for(const point of points){
      const {i,t,mask,blocked}=point
      const active=atoms.map((a,k)=>{
         const eligible=!(blocked&(1<<k))&&s.scores[i*3+k]>(k===0?.14:.02)
         return mask&(1<<k)||eligible?a:null
      })
      const wave=samples?phase(s,t,mask,active,mode!=='direct',elastic):[]
      const spec=read&&plausible(point)?fit(read(t).shape,mask,banks.map(a=>typical(a,t)),mode==='onePass'?1:6):[]
      for(const k of classes){
         if(blocked&(1<<k)||(!wave[k]&&!spec[k]))continue
         out.push({i,t,k,mask,p:s.scores[3*i+k],wave:wave[k],spec:spec[k]})
      }
   }
   return out
}

export type Report=ReturnType<typeof evidence>[number]
export function changes(s:Signal,rows:Report[],mode:Mode='full'):Change[]{
   const candidates=[]
   for(const {i,t,k,p,wave:w,spec:q} of rows){
      const coherent=mode!=='spectral'&&mode!=='onePass'&&w&&w.witness&&w.fit>.32&&w.early>.055&&
           w.late>.045&&w.fraction>.001&&(w.fit>.46||w.fraction>.10)&&Math.abs(w.lag)<950&&
           (k!==0||(w.fit>.70&&p>.14&&w.early>.3&&w.late>.25))
      // The residual must supplement a credible existing component.
      // Require both normalized gains to reach 0.2 on both splits.
      // Low notes alone are too ambiguous for a spectral kick rescue.
      const renewed=mode!=='phase'&&mode!=='direct'&&k!==0&&q&&q.reduction>.25&&q.minimum>.018&&
           q.estimate>.2&&q.rival>.2&&q.error<.30&&
           (k===2?q.consistency>.83&&p>.09:q.consistency>.94&&p>.18)
      if(!coherent&&!renewed)continue
      const level=coherent?w!.fit:q!.reduction
      const reason=coherent?'recurring waveform in the residual':'recurring spectral attack in the residual'
      const score=Math.min(.99,s.cuts[k]+.025+.12*level)
      candidates.push({i,t,k,reason,score})
   }
   // Never allow two promotions of one class to compete with each other.
   const chosen:Change[]=[]
   const blocked=classes.map(()=>new Set<number>())
   for(const {i,t,k,score,reason} of candidates.sort((a,b)=>b.score-a.score||a.i-b.i||a.k-b.k)){
      if(blocked[k].has(t))continue
      chosen.push({i,k,score,reason})
      for(let j=t-15;j<=t+15;j++)blocked[k].add(j)
   }
   return chosen.sort((a,b)=>a.i-b.i||a.k-b.k)
}

export function propose(signal:Signal):Change[]{
   return changes(signal,evidence(signal))
}

/** Optional affine registration. Always evaluated independently. */
export function proposeRate(signal:Signal):Change[]{
   return changes(signal,evidence(signal,'rate'),'rate')
}
