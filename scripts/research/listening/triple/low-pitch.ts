/** Candidate-local evidence distinguishing a pitched bass note from a
 * drum, including a falling kick tail. No score, timing label, file
 * ID, detected beat or fitted filter. Use the existing 12 kHz mono
 * stream, a lowpass and five 85.3 ms observations in a 338 ms ring. */
export const BOTTOM=64
const n=128,half=n/2,step=8,fs=12000/step
const centres=[-54,22,69,123,195] // milliseconds relative to this proposal
const starts=centres.map(ms=>Math.round(ms*fs/1000)-half)
const taps=Float64Array.from({length:49},(_,j)=>{
 const t=j-24,b=Math.PI*2*525/12000
 return (t===0?b:Math.sin(b*t)/t)*(.42+.5*Math.cos(Math.PI*t/24)+.08*Math.cos(2*Math.PI*t/24))/Math.PI
})
const scale=taps.reduce((s,v)=>s+v,0)
const order=new Uint8Array(n),windowed=new Float64Array(n)
const cos=new Float64Array(half),sin=new Float64Array(half)
for(let j=0;j<n;j++){
 order[j]=(order[j>>1]>>>1)|((j&1)<<6)
 windowed[j]=.5-.5*Math.cos(Math.PI*2*j/(n-1))
 if(j<half){cos[j]=Math.cos(2*Math.PI*j/n);sin[j]=-Math.sin(2*Math.PI*j/n)}
}
const clamp=(x:number)=>Math.min(1,Math.max(-1,x))
const compare=(x:number,y:number)=>(x-y)/(x+y+1e-14)
export type BottomReader=(frame:number,target:Float32Array,at?:number)=>void
export function lowPitch(pcm:Float32Array):BottomReader{
 const ring=new Float32Array(512),real=new Float64Array(n),imag=new Float64Array(n)
 const rows=starts.map(()=>new Float64Array(half))
 const mass=new Float64Array(5),pitch=new Float64Array(5),sharp=new Float64Array(5)
 let next=0,previous=-1
 function compute(k:number){
    const j=k*step
    let x=0
    for(let i=0;i<49;i++)x+=taps[i]*(pcm[j+i-24]||0)
    ring[k&511]=x/scale
 }
 function spectrum(a:number,row:Float64Array){
    for(let i=0;i<n;++i){
       real[order[i]]=windowed[i]*(a+i>=0?ring[(a+i)&511]:0)
       imag[i]=0
    }
    for(let d=1;d<n;d*=2){
       const w=n/(2*d)
       for(let j=0;j<n;j+=2*d)for(let k=j,z=j+d,t=0;k<j+d;k++,z++,t+=w){
           const r=real[z]*cos[t]-imag[z]*sin[t],s=imag[z]*cos[t]+real[z]*sin[t]
           real[z]=real[k]-r;imag[z]=imag[k]-s
           real[k]+=r;imag[k]+=s
       }
    }
    for(let i=0;i<half;i++)row[i]=real[i]*real[i]+imag[i]*imag[i]
 }
 return function read(frame,target,start=0){
    if(frame<previous||start<0||start+BOTTOM>target.length)throw Error('Invalid low-pitch frame')
    previous=frame
    const centre=Math.round(frame*fs/200)
    const stop=centre+starts[4]+n
    next=Math.max(next,centre+starts[0])
    while(next<stop)compute(next++)
    let at=start
    for(let s=0;s<5;s++){
       const q=rows[s]
       spectrum(centre+starts[s],q)
       let peak=3,lo=0,hi=0,c=0,square=0
       for(let j=3;j<=22;j++){
          lo+=q[j];c+=q[j]*j;square+=q[j]*j*j
          if(q[j]>q[peak])peak=j
       }
       for(let j=23;j<=44;j++)hi+=q[j]
       const slip=clamp(.5*(q[peak+1]-q[peak-1])/(Math.max(1e-16,2*q[peak]-q[peak+1]-q[peak-1])))
       const f=peak+slip
       const avg=c/(lo+1e-14)
       const spread=Math.sqrt(Math.max(0,square/(lo+1e-14)-avg*avg))
       const line=q[peak-1]+q[peak]+q[peak+1]
       let partials=0,rest=0
       for(let j=peak+2;j<=44;j++){
          const h=Math.round(j/f)
          if(h>=2&&Math.abs(j-h*f)<=1.2)partials+=q[j]
          else rest+=q[j]
       }
       mass[s]=Math.sqrt(lo)
       pitch[s]=f
       sharp[s]=line/(lo+q[2]+q[23]+1e-14)
       target[at++]=clamp((avg-8)*.1)
       target[at++]=clamp((f-8)*.1)
       target[at++]=clamp(spread*.25-.75)
       target[at++]=2*sharp[s]-1
       target[at++]=compare(lo,hi)
       target[at++]=compare(partials,rest)
       target[at++]=compare(partials,line)
       target[at++]=compare(q[peak-1],q[peak+1])
    }
    for(let s=0;s<4;s++){
       const l=rows[s],r=rows[s+1]
       let agreement=0,residual=0
       for(let j=3;j<=22;j++){
          agreement+=Math.sqrt(l[j]*r[j])
          residual+=Math.max(0,r[j]-l[j])
       }
       const d=pitch[s+1]-pitch[s]
       target[at++]=compare(mass[s+1],mass[s])
       target[at++]=2*agreement/(mass[s]*mass[s+1]+1e-14)-1
       target[at++]=2*residual/(mass[s+1]**2+1e-14)-1
       target[at++]=clamp(d/3)
       target[at++]=clamp(Math.abs(d)/2-.8)
    }
    target[at++]=compare(mass[1],mass[3])
    target[at++]=compare(mass[1],mass[4])
    target[at++]=clamp((pitch[3]-pitch[1])/4)
    target[at++]=clamp(.5*(sharp[2]+sharp[3])-sharp[1])
    if(at!==start+BOTTOM)throw Error('Incorrect low-pitch width')
 }
}
