/** Candidate-local statistics on the unchanged game proposals.
 * A 200 Hz clock with a 10 ms side observation. No new transform or stems.
 * Diagnostic feature superset. Production can omit unused columns. */
import {clamp} from '../../../../src/math.ts'
import {run,stage} from '../../../../src/music/pass.ts'
import {transientSteps,type ShortObserver} from '../../../../src/music/transients.ts'
import type {Air} from '../../../../src/music/tiles.ts'

const bands=[1,3,5,8,14,24,41,70,128],cuts=[1,5,14,41,128],texture=[3,14,41,128]
const legacy=[[-6,-2],[-1,2],[2,5],[5,10],[10,18]]
const places=[[-7,-1],[-1,2],[2,6],[6,14],[14,30]]
const R=18, M=34, width=R+M, S=6
const levels=[[-30,-8],[-8,-2],[-1,3],[3,8],[8,18],[18,33]]
export const FIELDS=137+places.length*M+S*9
const byte=(v:number)=>Math.round(255*clamp(v))
const quarter=(x:number)=>Math.sqrt(Math.sqrt(Math.max(0,x)))
const ratio=(x:number,y:number)=>x/(x+y+1e-10)
const med=(x:number,y:number,z:number)=>Math.max(Math.min(x,y),Math.min(Math.max(x,y),z))

/** Frequency-local energy that does and does not agree with a partial comb.
 * We keep a competing harmonic hypothesis and avoid a categorical F0 when
 * evidence is weak. This descriptor measures local regularity only. */
function partials(power:Float32Array,mag:Float32Array,peak:Float32Array,buffer:Uint8Array,at:number,sum:number){
 let n=0,top=0,total=0
 for(let k=2;k<106;k++)if(mag[k]>mag[k-1]&&mag[k]>=mag[k+1]&&power[k]>sum*.001){
    const l=mag[k-1],r=mag[k+1],m=mag[k]
    const sub=k+clamp(.5*(r-l)/Math.max(1e-10,2*m-l-r),-.5,.5)
    peak[2*n]=sub;peak[2*n+1]=m
    total+=m
    top=Math.max(top,m)
    n++
 }
 let best=0,other=0,low=0,inh=0
 for(let i=0;i<n;i++){
    const f=peak[2*i]
    if(f<2||f>32||peak[2*i+1]<top*.18)continue
    for(let d=1;d<=2;d++){
       const step=f/d
       if(step<1.78)continue
       let strength=0,miss=0,upper=0
       for(let j=0;j<n;j++){
         const a=peak[2*j],v=peak[2*j+1]
         const h=Math.round(a/step)
         const e=Math.abs(a-step*h)
         const q=h>=1&&h<=18?Math.max(0,1-e/(.41+.014*a)):0
         strength+=v*q
         miss+=v*Math.min(1,2*e/step)
         if(j!==i)upper+=v*q
       }
       const shape=(.36*strength+.64*upper)/(total+1e-8)
       if(shape>best){other=best;best=shape;low=step;inh=miss/(total+1e-8)}
       else other=Math.max(other,shape)
    }
 }
 buffer[at]=byte(best);buffer[at+1]=byte(other);buffer[at+2]=byte(low/32)
 buffer[at+3]=byte(inh);buffer[at+4]=byte(n/14);buffer[at+5]=byte(top/(total+1e-8))
}
function summary(n:number,air:Air){
 const frames=new Uint8Array(n*width)
 const mass=new Float32Array(S*n)
 // Time axis ring stores only the most recent 19 analysis frames.
 const size=19,ring=Array.from({length:size},()=>new Float32Array(129))
 const mem=new Float32Array(129),smooth=new Float32Array(129),power=new Float32Array(128)
 const previousWhite=new Float32Array(129),peak=new Float32Array(256)
 const observe:ShortObserver=(t,re,im)=>{
    const mag=ring[t%size],last=ring[(t+size-1)%size],two=ring[(t+size-2)%size]
    const short=ring[(t+size-3)%size],medium=ring[(t+size-8)%size],far=ring[(t+size-15)%size]
    let sum=0
    for(let k=1;k<128;k++){
       const e=re[k]*re[k]+im[k]*im[k]
       power[k]=e
       sum+=e
       mag[k]=Math.sqrt(e)
    }
    const eps=1e-14+sum*1e-9,small=Math.sqrt(sum)*.00035+1e-6
    let at=t*width
    // First 90 features retain the frozen input definition and precision.
    for(let k=0;k<8;k++){
       let v=0
       for(let j=bands[k];j<bands[k+1];j++)v+=power[j]
       frames[at++]=byte(Math.sqrt(v/(sum+eps)))
    }
    let sc=0,concentration=0,sv=0,sv0=0,sv1=0
    const base=at+10
    for(let k=0;k<4;k++){
       let up=0,all=0,whiten=0,superFlux=0,weighted=0,contrast=0,local=0
       let noisy=0,moved=0,previous=0,coherent=0,stable=0
       const a=cuts[k],b=cuts[k+1]
       for(let j=a;j<b;j++){
          const y=mag[j]
          const prior=k<2?last[j]:Math.max(last[j],last[j-1],last[j+1])
          const change=Math.max(0,y-prior)
          up+=change*change
          all+=power[j]
          const moving=j>=6?Math.max(two[j],two[j-1],two[j+1]):two[j]
          const localMax=j>51?Math.max(moving,two[j-2],two[Math.min(127,j+2)]):moving
          const d=Math.max(0,y-localMax)
          const bed=smooth[j]
          smooth[j]=bed+.067*(y-bed)
          const recent=Math.max(y,.954*mem[j]+.046*y)
          mem[j]=recent
          const norm=y/(recent+small*4)
          whiten+=Math.max(0,norm-previousWhite[j])
          previousWhite[j]=norm
          // Divisive gain control then stabilized root compression.
          const gain=Math.sqrt(1+y/(bed+4*small))-1
          contrast+=gain/(gain+.63)
          // SuperFlux-inspired prior maximum on the linear short transform.
          superFlux+=d
          weighted+=y
          local+=Math.sqrt(1+d/(bed+small*9))-1
          const h=med(short[j],medium[j],far[j])
          const p=med(mag[j-1],y,mag[j+1])
          noisy+=power[j]*p*p/(p*p+1.96*h*h+eps)
          const tail=Math.max(medium[j],medium[j-1],medium[j+1])
          moved+=Math.max(0,y-tail)
          coherent+=y*medium[j]
          previous+=medium[j]*medium[j]
          stable+=y*Math.min(1,h/(y+small))
          sc+=j*power[j];concentration=Math.max(concentration,power[j])
       }
       mass[t*S+k]=Math.sqrt(all)/80
       frames[at++]=byte(Math.sqrt(up/(all+eps)))
       frames[base+k]=byte(whiten/(b-a)*1.6)
       frames[base+4+k]=byte(contrast/(b-a))
       frames[base+8+k]=byte(superFlux/(weighted+(b-a)*small))
       frames[base+12+k]=byte(noisy/(all+eps))
       frames[base+16+k]=byte(local/(local+.48*(b-a)))
       frames[base+20+k]=byte(coherent/Math.sqrt((all+eps)*(previous+eps)))
       sv+=moved;sv0+=stable;sv1+=weighted
    }
    mass[t*S+4]=Math.max(air.edge[t*2]||0,air.edge[t*2+1]||0)
    mass[t*S+5]=Math.sqrt(sum)/80
    for(let k=0;k<3;k++){
       let arithmetic=0,log=0,top=0
       const a=texture[k],b=texture[k+1],m=b-a
       for(let j=a;j<b;j++){
          const p=power[j]
          log+=Math.log(p+eps)
          arithmetic+=p
          top=Math.max(top,p)
       }
       frames[at++]=arithmetic>eps*m?byte(Math.exp(log/m)/(arithmetic/m+eps)):0
       frames[at++]=byte(Math.sqrt(top/(arithmetic+eps)))
    }
    frames[base+24]=byte(Math.sqrt(sc/(128*sum+eps)))
    frames[base+25]=byte(Math.sqrt(concentration/(sum+eps)))
    frames[base+26]=byte(sv/(sv1+small))
    frames[base+27]=byte(sv0/(sv1+small))
    partials(power,mag,peak,frames,base+28,sum)
 }
 return {observe,frames,mass}
}
/** The accepted 137 inputs only need shape, not the lag search.
 * Preserve the original accumulation order for byte-level comparison. */
function envelope(pcm:Float32Array,center:number,v:Float32Array,at:number,buf:Float32Array){
 const first=center-288
 let sum=0,square=0,top=0
 for(let j=0;j<192;j++){
    const i=first+j*3
    const a=pcm[i-1]||0,b=pcm[i]||0,c=pcm[i+1]||0
    const x=(a+2*b+c)*.25
    buf[j]=x
    top=Math.max(top,Math.abs(a),Math.abs(b),Math.abs(c))
    sum+=x
    square+=a*a+b*b+c*c
 }
 if(square<1e-12)return
 let energy=0,tail=0
 const mean=sum/192
 for(let j=0;j<192;j++){
   const x=buf[j]-mean
   buf[j]=x
   if(j<96)energy+=x*x
 }
 tail=energy
 // Only the sliding variance used in the unchanged onset envelope.
 for(let k=1;k<=96;k++){
    const old=buf[k-1],next=buf[k+95]
    tail+=next*next-old*old
 }
 v[at]=byte(top/Math.sqrt(square/576)*.125)/255
 v[at+1]=byte((tail-energy)/(tail+energy+1e-12)*.5+.5)/255
}
function context(t:number,n:number,x:Float32Array,v:Float32Array,at:number,buf:Float64Array){
 buf.fill(0)
 for(let r=0;r<levels.length;r++){
   const [start,end]=levels[r],a=Math.max(0,t+start),b=Math.min(n,t+end)
   const size=Math.max(1,b-a)
   for(let j=a;j<b;j++)for(let k=0;k<S;k++)buf[r*S+k]+=x[j*S+k]
   for(let k=0;k<S;k++)buf[r*S+k]/=size
 }
 const scale=buf[2*S+5]+buf[S+5]+buf[3*S+5]+buf[2*S+4]
 for(let k=0;k<S;k++){
   const old=buf[k],pre=buf[k+S],on=buf[k+S*2],post=buf[k+S*3],ring=buf[k+S*4],far=buf[k+S*5]
   const floor=.002*scale+1e-7
   v[at+k]=ratio(on,old+floor)
   v[at+S+k]=ratio(on,pre+floor)
   v[at+2*S+k]=ratio(post,on+floor)
   v[at+3*S+k]=ratio(ring,on+floor)
   v[at+4*S+k]=ratio(far,on+floor)
   v[at+5*S+k]=ratio(on+post,old+pre+ring+far+floor)
   v[at+6*S+k]=ratio(Math.max(0,on-Math.min(pre,ring)),pre+ring+floor)
   const total=buf[5]+buf[S+5]+buf[4*S+5]+buf[5*S+5]+floor
   v[at+7*S+k]=quarter((old+pre+ring+far)/(total+old+pre+ring+far))
   v[at+8*S+k]=ratio(on,Math.min(pre,ring)+floor)
 }
}
export function* fieldSteps(pcm:Float32Array,rate:number,air:Air){
 if(rate!==12000)throw Error('Requires the 12 kHz stream')
 const n=Math.ceil(pcm.length/120)
 const {frames,observe,mass}=summary(n,air)
 const list=yield* stage(transientSteps(pcm,rate,air,observe),0,.73)
 const scratch=new Float32Array(192),buf=new Float64Array(6*S)
 const windows=[...legacy,...places]
 for(const [index,c] of list.entries()){
    if(!(index&31))yield .73+.27*index/Math.max(1,list.length)
    const v=new Float32Array(FIELDS)
    v.set(c.values)
    const t=c.frame>>1
    let at=41
    for(let r=0;r<windows.length;r++){
       if(r===5){
          for(const d of [2,6,12]){
             envelope(pcm,(t+d)*120,v,at,scratch)
             at+=2
          }
       }
       const [start,end]=windows[r],first=Math.max(0,t+start),last=Math.min(n,t+end)
       const count=r<5?R:M,offset=r<5?0:R
       const scale=1/(255*Math.max(1,last-first))
       for(let j=0;j<count;j++){
           let sum=0
           for(let k=first;k<last;k++)sum+=frames[k*width+offset+j]
           v[at++]=sum*scale
       }
    }
    context(t,n,mass,v,at,buf)
    c.values=v
 }
 return list
}
export function fields(...args:Parameters<typeof fieldSteps>){return run(fieldSteps(...args))}
