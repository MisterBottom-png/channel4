/** Phase-coherent branch. A repeated waveform is useful only after a
 * second isolated attack corroborates it. This branch is optional. */
import type {Signal} from '../types.ts'
import {affine} from './elastic.ts'

// 60 ms from 15 ms before a proposal. Allow +/-20 ms differential lag.
const span=2880, lag=960, stride=60
type Atom={samples: Float32Array; indices: Int32Array; first: number}
type Source=Atom&{witness:Atom}
export type Match={fit:number; early:number; late:number; fraction:number; lag:number; witness:boolean}

function extract(s:Signal,t:number,pad:number){
   const from=240*t-720-pad
   const n=span+2*pad
   const a=s.left,b=s.right
   let source=a
   if(a!==b){
      let l=0,r=0
      for(let j=Math.max(0,from+pad);j<Math.min(a.length,from+pad+span);j+=4){
         l+=a[j]*a[j];r+=b[j]*b[j]
      }
      if(r>l)source=b
   }
   const y=new Float32Array(n)
   // Pre-emphasis reduces domination by the lowest partials. Do not mix
   // two opposite-polarity channels into a cancellation.
   for(let j=Math.max(0,1-from);j<Math.min(n,source.length-from);j++){
      y[j]=source[from+j]-.94*source[from+j-1]
   }
   return y
}

function template(s:Signal,t:number):Atom{
   const samples=extract(s,t,0)
   const indices=new Int32Array(span/stride)
   // The sparse lag search uses even template indices. The other
   // template samples test the gain once the best lag is fixed.
   for(let i=0;i<span;i+=stride){
      let u=i
      for(let j=i+2;j<i+stride;j+=2)if(Math.abs(samples[j])>Math.abs(samples[u]))u=j
      indices[i/stride]=u
   }
   return {samples,indices,first:t}
}

function align(y:Float32Array,a:Atom){
   const x=a.samples,ids=a.indices
   let best=0,at=lag
   for(let d=0;d<=2*lag;d++){
      let dot=0
      for(let j=0;j<ids.length;j++){
         const i=ids[j]
         dot+=x[i]*y[d+i]
      }
      if(dot>best){best=dot;at=d}
   }
   return evaluate(y,x,at)
}

function evaluate(y:Float32Array,x:Float32Array,at:number){
   let xy=0,xx=0,yy=0
   for(let j=0;j<span;j+=2){
      const u=x[j],v=y[j+at]
      xy+=u*v;xx+=u*u;yy+=v*v
   }
   const scale=Math.max(0,xy/(xx+1e-14))
   const fit=xy/Math.sqrt(xx*yy+1e-24)
   let early=0,late=0
   for(let part=0;part<2;part++){
      let delta=0,total=0
      for(let j=part*span/2+1;j<(part+1)*span/2;j+=2){
         const v=y[j+at],err=v-scale*x[j]
         delta+=v*v-err*err
         total+=v*v
      }
      if(part)late=delta/(total+1e-14)
      else early=delta/(total+1e-14)
   }
   return {fit,scale,early,late,at,energy:scale*scale*xx,x}
}

function register(y:Float32Array,a:Atom,elastic:boolean){
   const fixed=align(y,a)
   if(!elastic||(fixed.fit>.45&&fixed.early>.08&&fixed.late>.06))return fixed
   const warped=affine(a.samples,y)
   if(!warped)return fixed
   const alt=evaluate(y,warped.samples,warped.at)
   return alt.fit>fixed.fit&&alt.early>.05&&alt.late>.04?alt:fixed
}

/** Search a bounded set of the clearest examples. Relative time alone
 * cannot establish a recurring sample. Both halves must predict well. */
export function recurrence(s:Signal,frames:number[],elastic=false):Source|null{
   for(let i=0;i<Math.min(4,frames.length-1);i++){
      const a=template(s,frames[i])
      for(let j=i+1;j<Math.min(8,frames.length);j++){
         if(Math.abs(frames[i]-frames[j])<50)continue
         const q=register(extract(s,frames[j],lag),a,elastic&&i===0&&j<=2)
         if(q.fit>.78&&q.early>.41&&q.late>.24){
            return {...a,witness:template(s,frames[j])}
         }
      }
   }
   return null
}

export function phase(s:Signal,t:number,mask:number,atoms:(Source|null)[],subtract:boolean,elastic=false){
   const options=atoms.map(a=>a&&Math.abs(t-a.first)>=50&&Math.abs(t-a.witness.first)>=50?a:null)
   if(!options.some((a,k)=>a&&!(mask&(1<<k))))return []
   const y=extract(s,t,lag)
   let power=0
   for(let j=lag;j<lag+span;j+=2)power+=y[j]*y[j]
   if(power<1e-13)return []
   // Matching pursuit on already accepted labels. Recompute the best
   // alignment on the signed residual after explaining each source.
   if(subtract)for(let pass=0;pass<2;pass++){
      let winner=-1,weight=0,d=0,g=0,part:Float32Array|null=null
      for(let k=0;k<3;k++){
         const a=options[k]
         if(!a||!(mask&(1<<k)))continue
         const q=register(y,a,elastic&&k>0)
         if(q.fit>.3&&q.early>.025&&q.late>.015&&q.energy>weight){
            winner=k;weight=q.energy;d=q.at;g=q.scale;part=q.x
         }
      }
      if(winner<0)break
      for(let j=0;j<span;j++)y[j+d]-=g*part![j]
      options[winner]=null
   }
   // Missing labels do not modify each other's evidence.
   return options.map((a,k):Match|null=>{
      if(!a||(mask&(1<<k)))return null
      const q=register(y,a,elastic&&k>0)
      // One isolated label can hide a second instrument. Its contaminant
      // must not be sufficient for a rescue. Independently re-register
      // the other example against the very same signed residual.
      const b=q.fit>.3&&q.early>.05&&q.late>.04?register(y,a.witness,elastic&&k>0):null
      const witness=!!b&&b.fit>.25&&b.early>.035&&b.late>.025
      return {fit:q.fit,early:q.early,late:q.late,fraction:q.energy/power,lag:q.at-lag,witness}
   })
}
