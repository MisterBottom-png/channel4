/** T7 observation. One 1024-point transform every 10 ms on the 48 kHz
 * buffer. Both channels share a single complex transform, so energy is
 * added per bin and anti-phase stereo never cancels a contact.
 *
 * Two planes per band leave this file:
 *  0 level, log2 magnitude relative to a reference taken from the recording
 *  1 novelty, rise over the frequency-local maximum 20 ms earlier
 * Playback gain cancels without any stored statistics. Every constant here
 * is a fixed design choice, never a fitted parameter. */
export const HOP=480,SIZE=1024,BANDS=40,PLANES=2,FRAME_HZ=100
const HALF=SIZE/2
export const FLOOR=2**-9,REACH=150
const win=new Float64Array(SIZE),rev=new Uint16Array(SIZE),co=new Float64Array(HALF),si=new Float64Array(HALF)
for(let i=0;i<SIZE;i++){
 win[i]=.5-.5*Math.cos(2*Math.PI*i/SIZE)
 rev[i]=(rev[i>>1]>>1)|((i&1)<<9)
 if(i<HALF){co[i]=Math.cos(2*Math.PI*i/SIZE);si[i]=-Math.sin(2*Math.PI*i/SIZE)}
}
/** Band edges in bins. Linear to 10, then geometric to 16.5 kHz. */
export const edges=(()=>{
 const e=[1,2,3,4,5,6,7,8,9,10,11],n=BANDS-10
 for(let k=1;k<=n;k++)e.push(Math.max(e[e.length-1]+1,Math.round(11*Math.pow(352/11,k/n))))
 return Int32Array.from(e)
})()
export function* bands(left:Float32Array,right=left):Generator<number,{n:number;mag:Float32Array}>{
 const n=Math.ceil(left.length/HOP),mag=new Float32Array(n*BANDS)
 const re=new Float64Array(SIZE),im=new Float64Array(SIZE),same=left===right
 for(let t=0;t<n;t++){
  if(!(t&255))yield t/n
  const from=t*HOP-HALF
  for(let i=0;i<SIZE;i++){
   const w=win[i],j=rev[i],a=left[from+i]
   re[j]=a===undefined?0:w*a
   const b=same?undefined:right[from+i]
   im[j]=b===undefined?0:w*b
  }
  for(let half=1;half<SIZE;half*=2){
   const size=half*2,step=SIZE/size
   for(let j=0;j<SIZE;j+=size)for(let k=j,z=j+half,w=0;k<j+half;k++,z++,w+=step){
    const x=re[z]*co[w]-im[z]*si[w],y=im[z]*co[w]+re[z]*si[w]
    re[z]=re[k]-x;im[z]=im[k]-y
    re[k]+=x;im[k]+=y
   }
  }
  // |L|^2+|R|^2 at bin j is half the sum of the two mirrored powers.
  const g=same?1:.25
  for(let b=0;b<BANDS;b++){
   let e=0
   for(let j=edges[b];j<edges[b+1];j++){
    let p=re[j]*re[j]+im[j]*im[j]
    if(!same){const q=SIZE-j;p+=re[q]*re[q]+im[q]*im[q]}
    e+=p*g
   }
   mag[t*BANDS+b]=Math.sqrt(e/(edges[b+1]-edges[b]))/SIZE*4
  }
 }
 return {n,mag}
}
export type Lens={n:number;x:Float32Array}
/** Planes in time-major order, x[t][plane][band]. The reference level is one
 * number per recording (reach 0), one per band and recording (reach WHOLE), or
 * a moving band mean over +-reach frames. The model file states which. */
export const WHOLE=510
export function planes(n:number,mag:Float32Array,reach=REACH):Lens{
 const x=new Float32Array(n*PLANES*BANDS),lev=new Float64Array(n*BANDS)
 // Loudness reference, the 95th percentile of frame RMS over the recording.
 const rms=new Float64Array(n)
 for(let t=0;t<n;t++){let e=0;for(let b=0;b<BANDS;b++)e+=mag[t*BANDS+b]**2;rms[t]=Math.sqrt(e/BANDS)}
 const loud=Float64Array.from(rms).sort()[Math.min(n-1,Math.floor(.95*n))]||0
 const eps=loud*FLOOR+1e-12
 for(let i=0;i<lev.length;i++)lev[i]=Math.log2(mag[i]+eps)
 const all=reach?0:lev.reduce((a,v)=>a+v,0)/lev.length,span=reach===WHOLE?n:reach
 for(let b=0;b<BANDS;b++){
  let sum=0,lo=0,hi=0
  for(let t=0;t<n;t++){
   while(hi<Math.min(n,t+span+1))sum+=lev[hi++*BANDS+b]
   while(lo<t-span)sum-=lev[lo++*BANDS+b]
   x[(t*PLANES)*BANDS+b]=(lev[t*BANDS+b]-(reach?sum/(hi-lo):all))*.5
   if(t>1){
    const p=(t-2)*BANDS,a=lev[p+b],l=b?lev[p+b-1]:a,r=b<BANDS-1?lev[p+b+1]:a
    x[(t*PLANES+1)*BANDS+b]=Math.max(0,lev[t*BANDS+b]-Math.max(a,l,r))*.5
   }
  }
 }
 return {n,x}
}
