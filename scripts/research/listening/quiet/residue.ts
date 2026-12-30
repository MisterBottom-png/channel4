/** Measure a new noisy component beneath a decay without isolating stems.
 * Linear-frequency bands pool the whitened excess, phase innovation, spread
 * and concentration of the residual. Keep the 100 Hz half-clock aligned with
 * the other features. No prior known rhythm or instrument is used. */
import type {Air} from '../../../../src/music/tiles.ts'
import type {ShortObserver} from '../../../../src/music/transients.ts'
const w=34
const cuts=[1,4,8,16,33,66,128]
const newFrame=()=>new Float32Array(129)
const div=(a:number,b:number)=>a/(a+b+1e-12)
const unit=(x:number)=>Math.round(Math.max(0,Math.min(1,x))*255)
const middle=(a:number,b:number,c:number)=>Math.max(Math.min(a,b),Math.min(Math.max(a,b),c))
const pooling=[[-1,2],[2,5],[5,11]]
export const RESIDUE=w*3
export function residue(n:number,air:Air){
 const packet=new Uint8Array(n*w)
 // Unit phasors and a small running spectral floor, not the spectrogram.
 const oldX=newFrame(),oldY=newFrame(),prevX=newFrame(),prevY=newFrame()
 const long=newFrame()
 const rb=Array.from({length:6},newFrame)
 const observe:ShortObserver=(t,re,im)=>{
    const x=rb[t%6],p=rb[(t+5)%6],q=rb[(t+4)%6],u=rb[(t+3)%6],s=rb[(t+1)%6]
    let energy=0
    for(let k=1;k<128;k++){
       const a=re[k],b=im[k],z=a*a+b*b
       x[k]=Math.sqrt(z)
       energy+=z
    }
    const size=Math.sqrt(energy)
    const eps=size*.00068+1e-6
    const here=t*w
    let residual=0,total=0
    for(let band=0;band<6;band++){
       const left=cuts[band],right=cuts[band+1],m=right-left
       let ampl=0,deviation=0,relative=0,excess=0,power=0,spread=0,e=0
       for(let k=left;k<right;k++){
         const a=x[k],b=p[k],c=q[k]
         // Prediction at constant phase velocity. If a partial is missing,
         // count positive spectral change and assign no frequency identity.
         const r=prevX[k],v=prevY[k]
         const A=r*r-v*v,B=2*r*v
         const X=(A*oldX[k]+B*oldY[k])*b
         const Y=(B*oldX[k]-A*oldY[k])*b
         const dx=re[k]-X,dy=im[k]-Y
         oldX[k]=r;oldY[k]=v
         const norm=1/(a+eps*.0625)
         prevX[k]=re[k]*norm;prevY[k]=im[k]*norm
         const err=Math.sqrt(dx*dx+dy*dy)
         const ref=middle(b,c,u[k])
         const nearby=band>=2?Math.max(b,p[k-1],p[k+1]):b
         // Sum a local spectral floor, an exponential moving average and
         // a drift-tolerant one-step envelope. Clip the influence of a
         // single high preceding peak on the sub-noise floor.
         const floor=eps+long[k]*.22
         long[k]+=.103*(a-long[k])
         const prior=.42*ref+.18*Math.min(nearby,1.55*ref+floor)+.24*b+.16*Math.min(ref,s[k])
         const d=Math.max(0,a-prior)
         const g=d/(a+prior+floor)
         const spreadTerm=Math.min(a,2*Math.max(x[k-1],x[k+1]))
         e+=a*a
         excess+=d
         power+=d*d
         relative+=g
         deviation+=a>=b?err/(a+b+floor):0
         spread+=spreadTerm*g
         ampl+=a
       }
       total+=ampl
       residual+=excess
       packet[here+band]=unit(relative*1.6/m)
       packet[here+band+6]=unit(deviation*1.25/m)
       packet[here+band+12]=unit(excess/(eps*m+ampl))
       packet[here+band+18]=unit(excess*excess/(m*(power+m*eps*eps)))
       packet[here+band+24]=unit(spread/Math.sqrt(m*(e+eps*eps)))
    }
    const j=2*t
    const high=air.edge
    const peak=Math.max(high[j]||0,high[j+1]||0)
    const before=Math.max(high[j-5]||0,high[j-4]||0,high[j-3]||0)
    let bed=0
    for(let i=j-14;i<j-4;i++)bed+=high[i]||0
    packet[here+30]=unit(div(peak,before+eps*.00024))
    packet[here+31]=unit(div(peak,.10*bed+eps*.00024))
    packet[here+32]=unit(div(peak*180,size+eps))
    packet[here+33]=unit(residual/(total+eps*32))
 }
 function write(frame:number,out:Float32Array,at=0){
    // Pool relative to the actual proposal's parity. The second sample of
    // an odd proposal is 5 ms after its true center.
    const t=(frame+1)>>1
    for(const [a,b] of pooling){
       const left=Math.max(0,t+a),right=Math.min(n,t+b)
       const den=1/(255*Math.max(1,right-left))
       for(let j=0;j<w;j++){
          let sum=0
          for(let k=left;k<right;k++)sum+=packet[k*w+j]
          out[at++]=sum*den
       }
    }
 }
 return {observe,write}
}
