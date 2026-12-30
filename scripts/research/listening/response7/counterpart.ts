/** Cross-fit the waveform at an existing attack. Choose a lag and level
 * from even blocks, then ask whether they predict the odd blocks better
 * than the same waveform at nearby wrong phases. Never fit a query to itself.
 * Everything in the bank comes from this recording and expires with it.
 */
import type {Signal,Change} from './types.ts'

const cell=60,span=16*cell,margin=3*cell+2 // 5 ms, 80 ms, ±15 ms, 12 kHz
const classes=[0,1,2],tiny=1e-14
type Patch={full:Float32Array;high:Float32Array}
type Atom={i:number;frame:number;p:Patch;taps:Int32Array}
type Fit={d:Atom;lag:number;slope:number;predicted:number;early:number;late:number;nullPeak:number;total:number}
type Mode='raw'|'pass'|'single'|'double'|'permissive'|'half'|'quorum'|'contrast'|'strong'
function extract(s:Signal,at:number,border:number):Patch{
   const from=at*cell-2*cell-border
   const x=s.pcm,n=span+2*border
   const full=new Float32Array(n),high=new Float32Array(n)
   let mean=0
   for(let j=from-120;j<from;j++)mean+=.02*((x[j]??0)-mean)
   for(let j=0;j<n;j++){
      const i=from+j
      const a=x[i]??0
      mean+=.02*(a-mean)
      full[j]=a-mean
      high[j]=a-(x[i-1]??0)
   }
   return {full,high}
}
// Four spaced landmarks per fit block. Adjacent withheld blocks never
// participate in this lag search. Indices refer to the unpadded donor.
function atom(s:Signal,i:number):Atom{
   const frame=s.frames[i],p=extract(s,frame,0)
   const taps=new Int32Array(32)
   for(let j=0;j<32;j++){
      const start=(j>>2)*2*cell+(j%4)*15
      let best=start
      for(let k=start+1;k<start+15;k++)if(Math.abs(p.high[k])>Math.abs(p.high[best]))best=k
      taps[j]=best
   }
   return {i,frame,p,taps}
}
function references(s:Signal){
   const pool=classes.map(()=>[] as number[])
   for(let i=0;i<s.frames.length;i++)for(const k of classes){
      if(!s.accepted[3*i+k]||s.scores[3*i+k]<(1+s.cuts[k])*.5)continue
      let clear=true
      for(let j=i;j>=0&&s.frames[i]-s.frames[j]<=6;j--){
         for(let l=0;l<3;l++)if(l!==k&&s.scores[3*j+l]>=s.cuts[l]*.75)clear=false
      }
      for(let j=i+1;j<s.frames.length&&s.frames[j]-s.frames[i]<=6;j++){
         for(let l=0;l<3;l++)if(l!==k&&s.scores[3*j+l]>=s.cuts[l]*.75)clear=false
      }
      if(clear)pool[k].push(i)
   }
   return pool.map((v,k)=>{
      const list:Atom[]=[]
      v.sort((a,b)=>s.scores[3*b+k]-s.scores[3*a+k]||a-b)
      for(const i of v){
         if(list.some(x=>Math.abs(x.frame-s.frames[i])<40))continue
         list.push(atom(s,i))
         if(list.length===8)break
      }
      return list
   })
}
function find(p:Patch,d:Atom):Fit|null{
   const a=d.p.high,b=p.high,taps=d.taps
   let best=0,lag=0,r=0,h=0
   // Dot products use only 32 samples per shift. The four best lags
   // are re-ranked on the complete first half of each block pair.
   const chosen=new Int32Array(4),weight=new Float64Array(4)
   for(let u=2;u<=margin*2-2;u++){
      let v=0,t=0
      for(let j=0;j<taps.length;j++){
         const k=taps[j],x=b[k+u]
         v+=a[k]*x;t+=x*x
      }
      if(v<=0||t<tiny)continue
      const value=v*v/t
      if(value<=weight[3])continue
      let at=3
      while(at>0&&value>weight[at-1]){
         chosen[at]=chosen[at-1];weight[at]=weight[at-1];at--
      }
      chosen[at]=u;weight[at]=value
   }
   for(let which=0;which<4;which++){
      if(!weight[which])break
      const u=chosen[which]
      let xx=0,xy=0,yy=0
      for(let j=0;j<span;j+=2*cell)for(let k=j;k<j+cell;k++){
         const x=a[k],y=b[k+u]
         xx+=x*x;xy+=x*y;yy+=y*y
      }
      if(xy<=0)continue
      const c=xy*xy/((xx+tiny)*(yy+tiny))
      if(c>best){best=c;lag=u;r=xy;h=xx}
   }
   if(best<1/64)return null
   const slope=r/h
   // Independent verification on the withheld blocks. A shifted null
   // keeps the energy of the observed signal exactly the same.
   let early=0,late=0,first=0,last=0,null1=0,null2=0,null3=0,null4=0
   for(let j=cell;j<span;j+=2*cell)for(let k=j;k<j+cell;k++){
      const y=b[lag+k],x=a[k]*slope
      const change=x*(2*y-x)
      if(j<6*cell){early+=change;first+=y*y}else{late+=change;last+=y*y}
      if(k-j>=12&&k-j<cell-12){
         const q1=a[k-12]*slope,q2=a[k+12]*slope,q3=a[k-3]*slope,q4=a[k+3]*slope
         null1+=q1*(2*y-q1);null2+=q2*(2*y-q2);null3+=q3*(2*y-q3);null4+=q4*(2*y-q4)
      }
   }
   const power=first+last+tiny
   const predicted=(early+late)/power
   const nullPeak=Math.max(0,null1,null2,null3,null4)*(cell/(cell-24))/power
   return {d,lag,slope,early:early/(first+tiny),late:late/(last+tiny),predicted,nullPeak,total:best}
}
function cancel(p:Patch,f:Fit){
   for(let i=0;i<span;i++){
      p.full[f.lag+i]-=f.slope*f.d.p.full[i]
      p.high[f.lag+i]-=f.slope*f.d.p.high[i]
   }
}
function lowCheck(p:Patch,f:Fit){
   let a=0,b=0
   for(let j=cell;j<span;j+=2*cell)for(let k=j;k<j+cell;k++){
      const x=f.d.p.full[k]*f.slope,y=p.full[k+f.lag]
      a+=x*(2*y-x);b+=y*y
   }
   return a/(b+tiny)
}
function ranked(y:Patch,list:Atom[],t:number){
   const out:Fit[]=[]
   for(const a of list)if(Math.abs(t-a.frame)>40){
      const f=find(y,a)
      if(f&&f.predicted>0)out.push(f)
   }
   return out.sort((a,b)=>b.predicted-a.predicted)
}
const credible=(f:Fit)=>f.early>0&&f.late>0&&f.predicted>Math.max(1/16,2*f.nullPeak)
export function inspect(signal:Signal,subtract=true,prior=false){
   const bank=references(signal)
   const {frames,accepted,scores,cuts}=signal
   const rows:Report[]=[]
   if(!bank.some(list=>list.length))return rows
   for(let i=0;i<frames.length;i++){
      const at=frames[i],base=3*i
      const active=classes.filter(k=>accepted[base+k])
      if(!active.length)continue
      const blocked=new Set(active)
      for(let j=i;j>=0&&at-frames[j]<=14;j--)for(const k of classes)if(scores[j*3+k]>=cuts[k]-.01)blocked.add(k)
      for(let j=i+1;j<frames.length&&frames[j]-at<=14;j++)for(const k of classes)if(scores[j*3+k]>=cuts[k]-.01)blocked.add(k)
      if(prior)for(const k of classes)if(scores[base+k]<.5*cuts[k])blocked.add(k)
      if(blocked.size===3)continue
      const y=extract(signal,at,margin)
      let masks=0
      if(subtract){
         const pending=active.slice()
         while(pending.length){
            let top:Fit|null=null,take=-1
            for(const k of pending){
               const f=ranked(y,bank[k],at)[0]
               if(f&&credible(f)&&f.predicted>.25&&(!top||f.predicted>top.predicted)){
                  top=f;take=k
               }
            }
            if(!top)break
            cancel(y,top);masks++
            pending.splice(pending.indexOf(take),1)
         }
      }
      for(const k of classes)if(!blocked.has(k)){
         const fit=ranked(y,bank[k],at)
         const evidence=fit.map(f=>({held:f.predicted,train:f.total,low:lowCheck(y,f),lag:f.lag-margin,
             early:f.early,late:f.late,nullPeak:f.nullPeak,pass:credible(f)}))
         if(evidence.length)rows.push({i,k,p:scores[base+k],masks,evidence})
      }
   }
   return rows
}
type Support={held:number;train:number;low:number;lag:number;early:number;late:number;nullPeak:number;pass:boolean}
type Report={i:number;k:number;p:number;masks:number;evidence:Support[]}
export function decisions(s:Signal,rows:Report[],mode:Mode='pass'):Change[]{
   const calls:Change[]=[]
   const seen=classes.map(()=>new Set<number>())
   for(const {i,k,p,evidence} of rows){
      const t=s.frames[i]
      if(seen[k].has(t))continue
      const votes=evidence.filter(f=>f.pass&&(k!==0||f.low>0))
      if(!votes.length)continue
      const q=votes[0]
      if((mode==='half'||mode==='quorum'||mode==='strong')&&p<s.cuts[k]/2)continue
      if((mode==='double'||mode==='quorum'||mode==='strong')&&votes.length<2)continue
      if(mode==='strong'&&Math.min(votes[0].held,votes[1].held)<.25)continue
      if(mode==='contrast'){
         // Require out-of-sample energy to cover the missing prior odds.
         // This is a conservative evidence test, not a posterior estimate.
         if(p<s.cuts[k]/4||votes.length<2)continue
         const required=s.cuts[k]*(1-p)/(Math.max(p,1e-8)*(1-s.cuts[k]))
         const support=votes.slice(0,2).reduce((a,v)=>a/Math.max(.001,1-Math.min(v.train,v.held)),1)
         if(support<required)continue
      }
      if(mode==='single'&&votes.length>1)continue
      if(mode!=='permissive'&&votes.length<2&&Math.min(q.train,q.held)<.5)continue
      const score=Math.min(1,s.cuts[k]+q.held*(1-s.cuts[k]))
      calls.push({i,k,score,reason:'phase prediction on withheld blocks'})
      for(let j=t-14;j<=t+14;j++)seen[k].add(j)
   }
   return calls
}
export function propose(signal:Signal):Change[]{
   return decisions(signal,inspect(signal,true,true),'quorum')
}
