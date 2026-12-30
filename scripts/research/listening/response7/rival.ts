/** Subtract a repeating combination only when it also occurs by itself.
 * Form a local reference from two separately observed, aligned strikes.
 * Compare the reference against the unexplained waveform at a third
 * attack, including the decay after the end of the lag search.
 */
import type {Change,Signal} from './types.ts'
import {space,read,filter,locate,compare,agreement,width,pad,fit,pre} from './matched.ts'
import type {Spectrum} from './matched.ts'

const ids=[0,1,2],step=240
interface View {high:Float32Array;raw:Float32Array}
interface Component extends View {
   k:number; a:number; b:number; ref:Spectrum; second:Float32Array; first:Float32Array; shift:number
}
type Node={i:number; t:number; mask:number; blocked:number}
type Aligned=ReturnType<typeof compare>&{at:number;contrast:number;source:Component}
const norm=(a:number,b:number)=>a/(b+1e-14)
export function sites(s:Signal,weak=false){
   const locations:Node[]=[],examples=ids.map(()=>[] as {t:number;p:number}[])
   const {frames,scores,cuts,accepted}=s
   for(let i=0;i<frames.length;i++){
      const u=3*i,t=frames[i],mask=accepted[u]+2*accepted[u+1]+4*accepted[u+2]
      if(!mask&&(!weak||ids.every(k=>scores[u+k]<.125*cuts[k])))continue
      let blocked=mask
      const rival=[0,0,0]
      let first=i
      while(first>0&&t-frames[first-1]<=14)first--
      for(let j=first;j<frames.length&&frames[j]-t<=14;j++){
         const gap=Math.abs(t-frames[j])
         for(const k of ids){
            const q=scores[j*3+k]
            if(q>=cuts[k]-.010001)blocked|=1<<k
            if(gap<=7)rival[k]=Math.max(rival[k],q)
         }
      }
      if(blocked!==7)locations.push({i,t,mask,blocked})
      for(const k of ids)if(accepted[u+k]&&blocked===(1<<k)&&scores[u+k]>=.68){
         const other=Math.max(rival[(k+1)%3],rival[(k+2)%3])
         if(other<=.38)examples[k].push({t,p:scores[u+k]-.75*other})
      }
   }
   const banks=examples.map(list=>list.sort((a,b)=>b.p-a.p||a.t-b.t).slice(0,8).map(x=>x.t))
   return {locations,banks}
}
function patch(s:Signal,t:number,r=pad):View{
   const from=t*step-pre-r,high=new Float32Array(width+2*r),raw=high.slice()
   let a=s.left
   if(a!==s.right){
      let l=0,h=0
      for(let i=Math.max(0,from+r);i<Math.min(from+r+width,a.length);i+=8){
         l+=a[i]*a[i];h+=s.right[i]*s.right[i]
      }
      if(h>l)a=s.right
   }
   for(let j=Math.max(0,1-from);j<Math.min(high.length,a.length-from);j++){
      raw[j]=a[from+j]
      high[j]=a[from+j]-.975*a[from+j-1]
   }
   return {high,raw}
}
function recurring(s:Signal,k:number,list:number[],temp:Spectrum,buf:Spectrum):Component|null{
   for(let i=0;i<Math.min(3,list.length-1);i++){
      const a=list[i],x=patch(s,a,0),ref=filter(x.high)
      for(let j=i+1;j<list.length;j++){
         const b=list[j]
         if(Math.abs(a-b)<50)continue
         const y=patch(s,b)
         const {at,contrast}=locate(ref,read(y.high,buf),temp)
         if(contrast<6)continue
         const q=compare(x.high,y.high,at)
         if(q.corr<.74||q.held<.32||q.early<.12||q.late<.08||q.gain<.08||q.gain>12)continue
         const high=new Float32Array(width),raw=high.slice()
         const second=y.high.slice(at,at+width)
         for(let l=0;l<width;l++){
            high[l]=(x.high[l]+second[l]/q.gain)*.5
            raw[l]=(x.raw[l]+y.raw[l+at]/q.gain)*.5
         }
         return {a,b,k,raw,high,ref:filter(high),first:x.high,second,shift:(at-pad)/2}
      }
   }
   return null
}
function evaluate(y:View,spec:Spectrum,atom:Component,tmp:Spectrum):Aligned{
   const {at,contrast}=locate(atom.ref,spec,tmp)
   return {...compare(atom.high,y.high,at),at,contrast,source:atom}
}
function apply(y:View,fit:Aligned){
   const {source,at,gain}=fit
   for(let j=0;j<width;j++){
      y.high[at+j]-=gain*source.high[j]
      y.raw[at+j]-=gain*source.raw[j]
   }
}
function findTime(s:Signal,node:Node,offset:number){
   const approximated=node.t+offset/step
   let i=node.i
   while(i+1<s.frames.length&&Math.abs(s.frames[i+1]-approximated)<Math.abs(s.frames[i]-approximated))i++
   while(i>0&&Math.abs(s.frames[i-1]-approximated)<Math.abs(s.frames[i]-approximated))i--
   if(Math.abs(s.frames[i]-node.t)>6)return node.i
   return i
}
function inspect(y:View,f:Aligned,s:Signal,node:Node,count:number,total:number){
   const {i,mask,t}=node
   const {at,source,gain,contrast,corr,early,late,held,power}=f
   const {k}=source
   const one=agreement(source.first,y.high,at,fit)
   const two=agreement(source.second,y.high,at,fit)
   const body=agreement(source.raw,y.raw,at,fit)
   const start=agreement(source.raw,y.raw,at,pre,fit)
   const lag=at-pad-source.shift
   const nearest=findTime(s,node,lag)
   const ratio=s.scores[i*3+k]/s.cuts[k]
   return {i,t,k,mask,count,nearest,lag,ratio,gain,contrast,corr,early,late,held,
       power:norm(power,total),witness:Math.min(one,two),body,start}
}
export type Finding=ReturnType<typeof inspect>
function analyseSite(s:Signal,node:Node,sources:Component[],temp:Spectrum,buf:Spectrum,
                     subtract:boolean,advance:boolean,rows:Finding[]){
   let options=sources.filter(x=>Math.abs(node.t-x.a)>50&&Math.abs(node.t-x.b)>50&&
         ((node.mask&(1<<x.k))||!(node.blocked&(1<<x.k))))
   if(!options.some(a=>!(node.blocked&(1<<a.k))))return
   const y=patch(s,node.t)
   let total=0
   for(let j=pad;j<pad+width;j++)total+=y.high[j]**2
   if(total<=1e-11)return
   let count=0
   if(subtract)while(options.some(z=>node.mask&(1<<z.k))){
      const spec=read(y.high,buf)
      let top:Aligned|null=null
      for(const source of options)if(node.mask&(1<<source.k)){
         const f=evaluate(y,spec,source,temp)
         if(f.corr>.26&&f.contrast>4&&f.held>.018&&f.gain>.01&&(!top||f.power>top.power))top=f
      }
      if(!top)break
      apply(y,top)
      count++
      const used=top.source
      options=options.filter(a=>a!==used)
   }
   options=options.filter(a=>!(node.mask&(1<<a.k)))
   while(options.length){
      const spec=read(y.high,buf)
      const ranked=options.map(a=>evaluate(y,spec,a,temp)).sort((a,b)=>b.power-a.power)
      const top=ranked[0]
      const refine=advance&&ranked.length>1&&top.corr>.40&&top.held>.12&&top.contrast>7
      for(const q of refine?[top]:ranked){
         if(q.corr>.07&&q.gain>0)rows.push(inspect(y,q,s,node,count,total))
      }
      if(!refine)break
      apply(y,top);count++
      options=options.filter(a=>a!==top.source)
   }
}
export function observations(s:Signal,weak=false,all=false){
   const {locations,banks}=sites(s,weak)
   const out:Record<'direct'|'residual'|'iterative',Finding[]>={direct:[],residual:[],iterative:[]}
   if(!banks.some(x=>x.length>=2)||!locations.length)return out
   const tmp=space(),buf=space()
   const sources=banks.map((v,k)=>recurring(s,k,v,tmp,buf)).filter((v):v is Component=>v!==null)
   if(!sources.length)return out
   for(const node of locations){
      if(all){
         analyseSite(s,node,sources,tmp,buf,false,false,out.direct)
         analyseSite(s,node,sources,tmp,buf,true,false,out.residual)
      }
      analyseSite(s,node,sources,tmp,buf,true,true,out.iterative)
   }
   return out
}
export type Method='basic'|'independent'|'conservative'|'open'|'loose'|'near'|'reference'
export function support(q:Finding,mode:Method){
   if(q.gain<.012||q.gain>8||q.corr<.17||q.contrast<5||q.early<=0||q.late<=0||q.held<.016)return false
   if(mode==='basic')return true
   if(q.witness<.13||q.power<.0004||Math.abs(q.lag)>1248)return false
   if(mode==='independent')return true
   if(q.k===0&&(q.corr<.42||Math.min(q.start,q.body)<.22||q.ratio<.12))return false
   if(q.k===2&&q.corr<.23)return false
   if(mode==='loose')return true
   if(q.contrast<7||q.power<.001||q.held<.035||q.witness<.18||q.corr<.24)return false
   if(mode==='open')return true
   if(q.ratio<.05&&q.corr<.52)return false
   if(mode==='reference'&&(q.ratio<.3||q.corr<.40))return false
   return true
}
export function decide(s:Signal,rows:Finding[],mode:Method,allowAlone=false){
   const sorted=rows.filter(q=>support(q,mode)&&(q.mask||(allowAlone&&q.ratio>=.25&&q.corr>.47)))
       .sort((a,b)=>b.held-a.held||a.i-b.i)
   const taken=ids.map(()=>new Set<number>())
   const out:Change[]=[]
   for(const q of sorted){
      const {k}=q,i=mode==='near'?q.nearest:q.i,t=s.frames[i]
      if(taken[k].has(t))continue
      let clear=true
      for(let j=i;j>=0&&t-s.frames[j]<=14;j--)if(s.scores[j*3+k]>=s.cuts[k]-.010001)clear=false
      for(let j=i+1;j<s.frames.length&&s.frames[j]-t<=14;j++)if(s.scores[j*3+k]>=s.cuts[k]-.010001)clear=false
      if(!clear)continue
      for(let f=t-14;f<=t+14;f++)taken[k].add(f)
      out.push({i,k,score:Math.min(.99,s.cuts[k]+.025+.12*q.corr),reason:'two matching phase-aligned decays'})
   }
   return out.sort((a,b)=>a.i-b.i||a.k-b.k)
}
export function propose(s:Signal){return decide(s,observations(s).iterative,'conservative')}
