/** Full-band transient evidence, computed on the retained playback channels.
 * One short streaming transform per 5 ms, no second copy of the recording.
 * The caller still supplies exactly the old candidate frames. */
const size=512,half=256
const order=new Uint16Array(size),windowed=new Float32Array(size)
const cos=new Float32Array(half),sin=new Float32Array(half)
for(let i=0;i<size;i++){
  order[i]=(order[i>>1]>>>1)|((i&1)<<8)
  windowed[i]=.5-.5*Math.cos(2*Math.PI*i/(size-1))
  if(i<half){cos[i]=Math.cos(2*Math.PI*i/size);sin[i]=-Math.sin(2*Math.PI*i/size)}
}
const stops=[1,2,4,6,9,13,19,29,44,65,91,129,181,238]
const times=[-15,-7,-3,0,2,5,10,18,33]
export const B=stops.length-1,ROWS=times.length-1,PLANE=B*ROWS,PATCH=3*PLANE
const ring=64,step=240
export function patches(left:Float32Array|null,right=left,prepared?:Float32Array){
 if(!prepared&&(!left!.length||left!.length!==right!.length))throw Error('Incorrect stereo lengths')
 const count=prepared?prepared.length/(B*3):Math.ceil(left!.length/step)
 const re=new Float32Array(size),im=new Float32Array(size)
 const past=Array.from({length:5},()=>new Float32Array(half))
 const frames=new Float32Array(ring*B*3)
 function analyze(i:number){
    const begin=(i%ring)*3*B
    if(prepared){frames.set(prepared.subarray(i*B*3,(i+1)*B*3),begin);return}
    const from=i*step-half
    let a=left!
    if(right!==left){
       // Use the higher-energy channel if stereo decorrelation would
       // cancel the onset. The smoother mono path remains the proposer.
       let l=0,r=0
       for(let j=Math.max(0,from);j<Math.min(left!.length,from+size);j++){
          l+=left![j]*left![j];r+=right![j]*right![j]
       }
       if(r>l)a=right!
    }
    for(let j=0;j<size;j++){
       re[order[j]]=windowed[j]*(a[from+j]||0)
       im[j]=0
    }
    for(let block=1;block<size;block*=2){
       const width=block*2
       for(let j=0;j<size;j+=width)for(let k=j,z=j+block,w=0;k<j+block;k++,z++,w+=size/width){
           const x=re[z]*cos[w]-im[z]*sin[w],y=im[z]*cos[w]+re[z]*sin[w]
           re[z]=re[k]-x;im[z]=im[k]-y
           re[k]+=x;im[k]+=y
       }
    }
    const now=past[i%5],two=past[(i+3)%5],four=past[(i+1)%5]
    const pos=(i%ring)*3*B
    for(let k=0;k<B;k++){
       const low=stops[k],high=stops[k+1]
       let s=0,p=0,f=0
       for(let j=low;j<high;j++){
          const v=re[j]*re[j]+im[j]*im[j]
          const y=Math.sqrt(v)
          now[j]=y
          const t=j<6?two[j]:Math.max(two[j],.85*two[j-1],.85*two[j+1])
          const u=j<6?four[j]:Math.max(four[j],.85*four[j-1],.85*four[j+1])
          s+=y;p+=v
          f+=Math.max(0,y-.61*t-.39*u)
       }
       const w=1/(high-low)
       frames[pos+k]=Math.sqrt(p*w)
       // Attenuate isolated peaks of the same RMS in favor of a
       // broadband noise floor. Every band retains a raw-energy path.
       frames[pos+B+k]=s*w*(s*s*w/(p+1e-14))
       frames[pos+B*2+k]=f*w
    }
 }
 let end=0,previous=-1
 function write(t:number,out:Float32Array,start=0){
    if(t<previous||t<0||t>=count||start<0||start+PATCH>out.length)throw Error('Invalid candidate range')
    previous=t
    while(end<Math.min(count,t+33))analyze(end++)
    for(let r=0;r<ROWS;r++){
       const lo=Math.max(0,t+times[r]),hi=Math.min(count,t+times[r+1])
       const w=1/Math.max(1,hi-lo)
       for(let k=0;k<3*B;k++){
          let z=0
          for(let j=lo;j<hi;j++)z+=frames[(j%ring)*3*B+k]
          out[start+Math.floor(k/B)*PLANE+B*r+k%B]=z*w
       }
    }
 }
 function* collect(){
    const table=new Float32Array(count*B*3)
    for(let i=0;i<count;i++){
       if(!(i%96))yield i/count
       analyze(i)
       const pos=(i%ring)*3*B
       table.set(frames.subarray(pos,pos+3*B),3*B*i)
    }
    return table
 }
 return {write,collect}
}
