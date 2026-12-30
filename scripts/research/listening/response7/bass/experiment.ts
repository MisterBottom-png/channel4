/** Leave-one-neighbourhood-out low waveform projection. No state persists
 * between recordings. Fits and alignment offsets are discarded immediately.
 * The reference and target are both parts of this same mixed recording. */
import type {Change, Signal} from '../types.ts'

// 2 kHz permits integer positions on the original 5 ms proposal grid.
// Centered, unit-DC windowed sinc for the sub-400 Hz view. A one-pole DC
// blocker attenuates offsets and the very slow drift of a microphone.
const width=24,step=6
const filter=Float64Array.from({length:2*width+1},(_,i)=>{
   const j=i-width,x=2*Math.PI*400/12000
   return (j?Math.sin(x*j)/j:x)*(.42+.5*Math.cos(Math.PI*j/width)+.08*Math.cos(2*Math.PI*j/width))
})
const scale=filter.reduce((a,b)=>a+b,0)
const decay=Math.exp(-2*Math.PI*20/2000)
const padding=512
// A second zero-phase view isolates deep drum motion below the usual
// snare-body region. Retain the wider view for aligning the harmonics
// of the nuisance note before projecting it out of the lower one.
const bassFilter=Float64Array.from({length:65},(_,i)=>{
   const j=i-32,x=2*Math.PI*125/2000
   return (j?Math.sin(x*j)/j:x)*(.42+.5*Math.cos(Math.PI*j/32)+.08*Math.cos(2*Math.PI*j/32))
})
const bassScale=bassFilter.reduce((a,b)=>a+b,0)
export function deep(x:Float32Array){
   const y=new Float32Array(x.length)
   for(let i=32;i<x.length-32;i++){
      let a=bassFilter[32]*x[i]
      for(let d=1;d<=32;d++)a+=(x[i-d]+x[i+d])*bassFilter[32+d]
      y[i]=a/bassScale
   }
   return y
}
export function bottom(pcm:Float32Array){
   const n=Math.ceil(pcm.length/step),y=new Float32Array(n+2*padding)
   let dc=0
   for(let i=0;i<n;i++){
      const start=i*step-width
      let a=0
      for(let j=Math.max(0,-start);j<Math.min(filter.length,pcm.length-start);j++)a+=pcm[start+j]*filter[j]
      const x=a/scale
      dc=decay*dc+(1-decay)*x
      y[padding+i]=x-dc
   }
   return y
}
const first=-24,last=168,late=208,end=424
const tiny=1e-16
function power(x:Float32Array,t:number,a:number,b:number){
   let e=0
   for(let i=t+a;i<t+b;i++)e+=x[i]*x[i]
   return e
}

/** Require a full excursion and return before accepting periodicity. This
 * prevents near-zero shifts of smooth noise counting as a bass period. */
function periodic(x:Float32Array,t:number){
   const lo=t+late,hi=t+end-56
   let crossing=false,best=0
   for(let d=3;d<=56;d++){
      let ab=0,aa=0,bb=0
      for(let i=lo;i<hi;i+=2){
         const a=x[i],b=x[i+d]
         ab+=a*b;aa+=a*a;bb+=b*b
      }
      if(ab<0)crossing=true
      if(crossing&&d>=7&&ab>0)best=Math.max(best,ab/Math.sqrt(aa*bb+tiny))
   }
   return best
}
interface Row {i:number;t:number;p:number;rank:number;occupied:boolean;attack:number;tail:number}
interface Fit {offset:number;fraction:number;gain:number;share:number}
const share=(a:number,b:number,c:number)=>Math.min(1,c*c/(a*b+tiny))

/** First search cheaply at 1 ms spacing. Refine the winning displacement
 * at 0.5 ms, then solve for the optimal interpolation between neighbours.
 * For u+f*v the maximizing f of <x,u+f*v>² / ||u+f*v||² has a linear
 * stationary equation. Include both endpoints, and allow reversed polarity. */
export function project(x:Float32Array,t:number,y:Float32Array,u:number,lo:number,hi:number,fractional:boolean):Fit{
   const radius=32
   let pos=0,quality=-1
   for(let d=-radius;d<=radius;d+=2){
      let a=0,b=0
      for(let j=lo;j<hi;j+=3){
         const v=y[u+j+d]
         a+=x[t+j]*v;b+=v*v
      }
      const s=a*a/(b+tiny)
      if(s>quality){quality=s;pos=d}
   }
   let xx=0,xy=0,yy=0,z=u+pos
   let best=-1
   for(let d=Math.max(-radius,pos-1);d<=Math.min(radius,pos+1);d++){
      let a=0,b=0,c=0
      for(let j=lo;j<hi;j++){
         const p=x[t+j],q=y[u+d+j]
         a+=p*p;b+=q*q;c+=p*q
      }
      const s=share(a,b,c)
      if(s>best){best=s;xx=a;xy=c;yy=b;z=u+d}
   }
   const fit:Fit={offset:z,fraction:0,gain:xy/(yy+tiny),share:best}
   if(!fractional||best<.25)return fit
   for(let sign=-1;sign<=1;sign+=2){
      if(Math.abs(z+sign-u)>radius)continue
      let xd=0,yd=0,dd=0
      for(let j=lo;j<hi;j++){
         const q=y[z+j],d=y[z+j+sign]-q
         xd+=x[t+j]*d;yd+=q*d;dd+=d*d
      }
      const denom=xy*dd-xd*yd
      if(Math.abs(denom)<=tiny)continue
      const f=(xd*yy-xy*yd)/denom
      if(!(f>0&&f<1))continue
      const a=xy+f*xd,b=yy+2*f*yd+f*f*dd,s=share(xx,b,a)
      if(s>fit.share){
         fit.offset=sign<0?z-1:z
         fit.fraction=sign<0?1-f:f
         fit.gain=a/(b+tiny)
         fit.share=s
      }
   }
   return fit
}
function prediction(x:Float32Array,f:Fit,j:number){
   const q=f.offset+j
   return f.gain*(x[q]+f.fraction*(x[q+1]-x[q]))
}
function shortlist(rows:Row[]){
   rows.sort((a,b)=>b.rank-a.rank||a.i-b.i)
   const picked:Row[]=[]
   for(const a of rows){
      if(picked.every(b=>Math.abs(a.t-b.t)>=480))picked.push(a)
      if(picked.length===24)break
   }
   return picked
}
export function windows(signal:Signal,x:Float32Array){
   const {frames,scores,accepted}=signal,cut=signal.cuts[0]
   const kicks:Row[]=[],notes:Row[]=[],queries:Row[]=[]
   let left=0
   for(let i=0;i<frames.length;i++){
      const t=padding+10*frames[i],p=scores[3*i]
      const attack=power(x,t,first,last),pre=power(x,t,-192,-36)
      const tail=power(x,t,late,end)
      if(attack<1e-11||attack<pre*.5)continue
      while(frames[i]-frames[left]>14)left++
      let occupied=false,near=p
      for(let j=left;j<frames.length&&frames[j]-frames[i]<=14;j++){
         const gap=Math.abs(frames[i]-frames[j])
         if(gap<=6)near=Math.max(near,scores[3*j])
         // Match the exact floating-point clock comparison used by classify.
         if(accepted[3*j]&&Math.abs(frames[i]/200-frames[j]/200)<.070)occupied=true
      }
      const pulse=attack/(attack+tail+pre+tiny)
      const a:Row={i,t,p,rank:p*pulse,occupied,attack,tail}
      if(accepted[3*i]&&p>=(1+cut)/2&&attack>3*pre&&attack>1.5*tail)kicks.push(a)
      if(!occupied&&near<cut&&attack>2*pre&&tail>.10*attack&&t+end<=x.length-padding){
         const tone=periodic(x,t)
         if(tone>=.80)notes.push({...a,rank:tone*(1-near)*attack/(attack+pre)})
      }
      if(p>=cut||(!occupied&&p>=.005&&p===near))queries.push(a)
   }
   return {kicks:shortlist(kicks),notes:shortlist(notes),queries}
}

/** Two independent repeats must explain both parts of the contact. Fitting
 * one signed gain on the whole attack and reusing it for the early and late
 * tests penalizes a chance match to a similar sinusoid in just one part. */
function witness(x:Float32Array,t:number,y:Float32Array,center:number,kicks:Row[],fractional:boolean,single:boolean){
   const split=52
   const start=power(x,t,first,split),body=power(x,t,split,last)
   let one=0,two=0
   if(Math.min(start,body)<1e-12)return 0
   for(const a of kicks){
      if(Math.abs(center-a.t)<640)continue
      const f=project(x,t,y,a.t,first,last,fractional)
      if(f.share<.75)continue
      let e=0,b=0
      for(let j=first;j<last;j++){
         const d=x[t+j]-prediction(y,f,j)
         if(j<split)e+=d*d
         else b+=d*d
      }
      if(e>.5*start||b>.5*body)continue
      if(f.share>one){two=one;one=f.share}
      else if(f.share>two)two=f.share
   }
   return single?one:two
}
export type Mode='single'|'direct'|'integer'|'wide'|'full'
export function compare(signal:Signal,mode:Mode):Change[]{
   if(signal.pcm.length<3840||signal.frames.length<2)return []
   const wide=bottom(signal.pcm)
   const x=mode==='wide'?wide:deep(wide)
   const {queries,kicks,notes}=windows(signal,x)
   const fractional=mode!=='integer',cancel=mode!=='single'&&mode!=='direct'
   const residual=new Float32Array(last-first)
   const out:Change[]=[],cut=signal.cuts[0]
   for(const a of queries){
      let note:Fit|undefined
      if(cancel&&a.tail>.04*a.attack&&a.t+end<=x.length-padding)for(const b of notes){
         if(Math.abs(a.t-b.t)<640)continue
         const q=project(wide,a.t,wide,b.t,late,end,fractional)
         if(q.share>=.90&&(!note||q.share>note.share))note=q
      }
      // The bass gain and delay are estimated entirely after the attack.
      // A repeated sustained note must predict the attack out of sample.
      let remains=1
      if(note){
         let e=0
         for(let j=first;j<last;j++){
            const d=x[a.t+j]-prediction(x,note,j)
            residual[j-first]=d;e+=d*d
         }
         remains=e/a.attack
      }
      const removed=!!note&&remains<1
      if(a.p>=cut&&(!removed||remains>.10))continue
      const confidence=removed?
         witness(residual,-first,x,a.t,kicks,fractional,false):
         witness(x,a.t,x,a.t,kicks,fractional,mode==='single')
      if(a.p>=cut){
         if(!confidence)out.push({i:a.i,k:0,score:a.p*remains,reason:'repeated pitched attack'})
      }else if(!a.occupied&&confidence>=cut){
         out.push({i:a.i,k:0,score:confidence,reason:removed?'kick after bass projection':'recurring low transient'})
      }
   }
   return out
}

export function propose(signal:Signal):Change[]{
   return compare(signal,'full')
}
