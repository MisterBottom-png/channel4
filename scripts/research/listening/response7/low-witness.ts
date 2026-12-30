/** Is the impact also present above the bass band, at the same lag?
 * Fit timing in the low band alone. Only allow the residual high band
 * to refine the phase by at most 1 ms. Require two other kick events.
 */
import type {Change,Signal} from './types.ts'
import {bottom,deep,windows,project} from './bass/experiment.ts'
const tiny=1e-14
const normalized=(u:number,a:number,b:number)=>u/Math.sqrt(a*b+tiny)
function upper(pcm:Float32Array){
   const y=new Float32Array(pcm.length+4096)
   // A difference of first differences removes the low periodic body.
   for(let j=2;j<pcm.length;j++)y[j+2048]=pcm[j]-1.7*pcm[j-1]+.7*pcm[j-2]
   return y
}
function correlate(x:Float32Array,a:number,b:number,lo:number,hi:number,step=1){
   let u=0,v=0,z=0
   for(let j=lo;j<hi;j+=step){
      const p=x[a+j],q=x[b+j]
      u+=p*p;v+=q*q;z+=p*q
   }
   return normalized(z,u,v)
}
function confirm(x:Float32Array,y:Float32Array,at:number,b:number,expected:number,sign:number){
   const t=2048+at*60,r=2048+b*60
   let best=0,offset=0
   for(let q=expected-12;q<=expected+12;q++){
      const c=sign*correlate(y,t,r+q,-90,240)
      if(c>best){best=c;offset=q}
   }
   const late=sign*correlate(y,t,r+offset,240,840)
   const broad=sign*correlate(x,512+at*10,512+b*10+Math.round(offset/6),-20,155)
   return {initial:best,late,broad,offset}
}
type Source=ReturnType<typeof confirm>&{low:number;negative:boolean}
export type Proposal={i:number;ratio:number;voices:Source[];nuisance:number;level:number}
export function candidates(s:Signal){
   const rows:Proposal[]=[]
   const {frames,scores,accepted}=s,cut=s.cuts[0]
   let nk=0
   for(let i=0;i<frames.length;i++)if(accepted[3*i]&&scores[3*i]>=(1+cut)/2)nk++
   if(nk<2||s.pcm.length<3840)return rows
   const x=bottom(s.pcm),y=deep(x)
   const {kicks,notes,queries}=windows(s,y)
   if(kicks.length<2)return rows
   const z=upper(s.pcm)
   for(const a of queries){
      if(a.p>=cut||a.occupied)continue
      const voices:Source[]=[]
      let level=0
      for(const b of kicks){
         if(Math.abs(a.t-b.t)<640)continue
         const q=project(y,a.t,y,b.t,-24,168,true)
         if(q.share<.75)continue
         // Mapping from the 2 kHz filter to 12 kHz in raw samples.
         const lag=Math.round((q.offset+q.fraction-b.t)*6)
         const proof=confirm(x,z,frames[a.i],frames[b.i],lag,Math.sign(q.gain))
         voices.push({low:q.share,negative:q.gain<0,...proof})
         level=Math.max(level,q.share)
      }
      if(voices.length<2)continue
      let nuisance=0
      // An independently recurring pitched note can be a better fit.
      for(const b of notes){
         if(Math.abs(a.t-b.t)<640)continue
         const q=project(x,a.t,x,b.t,-24,168,true)
         const tail=project(x,a.t,x,b.t,208,424,true)
         nuisance=Math.max(nuisance,Math.min(q.share,tail.share))
      }
      rows.push({i:a.i,ratio:a.p/cut,level,voices,nuisance})
   }
   return rows
}
export type Rule='one'|'wide'|'cross'|'doubled'|'strict'|'pitched'
export function decide(s:Signal,rows:Proposal[],how:Rule='doubled'){
   const out:Change[]=[]
   for(const q of rows){
      const list=q.voices.filter(x=>{
         if(how==='wide')return x.broad>.85
         if(how==='one')return x.initial>.3&&x.late>.15
         if(x.initial<.22||x.late<.1||x.broad<.65) return false
         if(how==='strict'&&(x.initial<.4||x.late<.25||x.low<.85||x.negative))return false
         return true
      })
      if(list.length<(how==='one'?1:2))continue
      if(how!=='cross'&&how!=='wide'&&how!=='one'&&q.ratio<.125)continue
      if(how==='pitched'&&q.nuisance>.75)continue
      const score=Math.min(.99,s.cuts[0]+.1*q.level)
      out.push({i:q.i,k:0,score,reason:'cross-band kick recurrence'})
   }
   return out
}
