/** Whiten a reference attack, locate it in a second window by
 * regularised cross-correlation, then predict the following samples.
 * Only the first 30 ms are used for lag search and amplitude fitting.
 * All spectra are short-lived and specific to the current recording. */
const n=4096, half=n/2
export const pad=1296, fit=1440, width=3360, pre=480
// Maximum displacement 27 ms. Sources include 10 ms of pre-roll.
const order=new Uint16Array(n)
const cs=new Float64Array(half),sn=cs.slice()
for(let i=0;i<n;i++){
   order[i]=(order[i>>1]>>1)|((i&1)<<11)
   if(i<half){const a=Math.PI*i/half;cs[i]=Math.cos(a);sn[i]=-Math.sin(a)}
}
function transform(re:Float64Array,im:Float64Array){
   for(let size=2;size<=n;size*=2){
      const h=size>>1,step=n/size
      for(let base=0;base<n;base+=size){
         for(let i=base,j=base+h,p=0;i<base+h;i++,j++,p+=step){
            const r=re[j]*cs[p]-im[j]*sn[p],m=im[j]*cs[p]+re[j]*sn[p]
            re[j]=re[i]-r;im[j]=im[i]-m
            re[i]+=r;im[i]+=m
         }
      }
   }
}
export type Spectrum={re:Float64Array;im:Float64Array}
export const space=():Spectrum=>({re:new Float64Array(n),im:new Float64Array(n)})
export function read(y:Float32Array,s: Spectrum=space(),length=fit+2*pad){
   const {re,im}=s
   im.fill(0)
   for(let i=0;i<length;i++)re[order[i]]=y[i]
   for(let i=length;i<n;i++)re[order[i]]=0
   transform(re,im)
   return s
}
export function filter(x:Float32Array){
   const s=read(x,space(),fit),{re,im}=s
   let sum=0
   for(let i=0;i<n;i++)sum+=re[i]**2+im[i]**2
   // Soft prewhitening. Do not divide by empty Fourier bins.
   const floor=sum/n/4+1e-14
   for(let i=0;i<n;i++){
      const c=1/Math.sqrt(floor+re[i]**2+im[i]**2)
      re[i]*=c;im[i]*=c
   }
   return s
}
export function locate(ref:Spectrum,data:Spectrum,temp:Spectrum){
   // Transform of the conjugate product. Magnitudes need only the
   // relative scale of this one search. Never allow circular overlap.
   const {re,im}=temp
   for(let i=0;i<n;i++){
      const k=order[i],u=ref.re[i],v=ref.im[i],x=data.re[i],y=data.im[i]
      re[k]=u*x+v*y;im[k]=v*x-u*y
   }
   transform(re,im)
   let best=0,at=pad,sum=0
   for(let j=0;j<=2*pad;j++){
      const y=re[j]
      sum+=y*y
      if(y>best){best=y;at=j}
   }
   // A narrow match should exceed responses at distant wrong lags.
   const lo=Math.max(0,at-24),hi=Math.min(2*pad,at+24)
   for(let i=lo;i<=hi;i++)sum-=re[i]*re[i]
   return {at,contrast:best/Math.sqrt(Math.max(0,sum)/(2*pad-hi+lo)+1e-16)}
}
export function compare(x:Float32Array,y:Float32Array,at:number){
   let xx=1e-14,xy=0,yy=1e-14
   for(let j=0;j<fit;j++){
      const a=x[j],b=y[at+j]
      xx+=a*a;xy+=a*b;yy+=b*b
   }
   const gain=xy/xx
   // Fixed gain on two later, non-overlapping segments. Also retain a
   // same-lag test of the second donor, which was not used for fitting.
   let early=0,late=0,ep=1e-14,lp=1e-14
   for(let j=fit;j<width;j++){
      const a=gain*x[j],b=y[at+j]
      if(j<fit+720){early+=a*(2*b-a);ep+=b*b}
      else{late+=a*(2*b-a);lp+=b*b}
   }
   return {gain,corr:xy/Math.sqrt(xx*yy),early:early/ep,late:late/lp,
      held:(early+late)/(ep+lp),power:xx*gain*gain}
}
export function agreement(x:Float32Array,y:Float32Array,t:number,from=0,to=width){
   let xx=1e-14,xy=0,yy=1e-14
   for(let j=from;j<to;j++){
      const a=x[j],b=y[t+j]
      xx+=a*a;yy+=b*b;xy+=a*b
   }
   return xy/Math.sqrt(xx*yy)
}
