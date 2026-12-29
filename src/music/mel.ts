/** Beat This! input from Web Audio's fixed 48 kHz mono downmix.
 * Linear-phase polyphase resampling keeps transient timestamps centred.
 * The 147/320 ratio is exact. No dependency on the playback device. */
const N=1024, HALF=N/2, BANK=128, HOP=441
const TAU=Math.PI*2
const windowing=new Float32Array(N)
const rev=new Uint16Array(N), cs=new Float32Array(HALF), sn=new Float32Array(HALF)
let filters:{start:number,weights:Float32Array}[]=[]
function coefficients(){
  if(filters.length)return
  for(let i=0;i<N;i++){
    rev[i]=(rev[i>>1]>>1)|((i&1)*HALF)
    windowing[i]=(.5-.5*Math.cos(TAU*i/N))/Math.sqrt(N)
    if(i<HALF){cs[i]=Math.cos(TAU*i/N);sn[i]=-Math.sin(TAU*i/N)}
  }
  // Slaney's linear-to-log mel scale. Triangles are not area normalised.
  const logstep=Math.log(6.4)/27
  const mel=(f:number)=>f<1000?f*.015:15+Math.log(f/1000)/logstep
  const hz=(m:number)=>m<15?m/.015:1000*Math.exp((m-15)*logstep)
  const low=mel(30),high=mel(11000)
  const vertices=Array.from({length:BANK+2},(_,i)=>hz(low+i*(high-low)/(BANK+1))*N/22050)
  filters=Array.from({length:BANK},(_,i)=>{
    const a=vertices[i],b=vertices[i+1],c=vertices[i+2]
    const start=Math.ceil(a), weights=new Float32Array(Math.max(0,Math.floor(c)-start+1))
    for(let j=0;j<weights.length;j++)weights[j]=Math.min((start+j-a)/(b-a),(c-start-j)/(c-b))
    return {start,weights}
  })
}

/** Run a centred 1024-sample Hann STFT on a single model window.
 * Read the true adjacent samples at internal window boundaries, mirroring
 * only at the two ends of the recording (PyTorch reflect padding). */
export function logMels(audio:Float32Array,base:number,resampled:number,count:number,mel:Float32Array) {
  coefficients()
  const re=new Float32Array(N), im=new Float32Array(N)
  for(let f=0;f<count;f++){
    for(let j=0;j<N;j++){
      const index=(base+f)*HOP+j-HALF
      const t=index<0?-index:index>=resampled?2*(resampled-1)-index:index
      re[rev[j]]=audio[t-(base-2)*HOP]*windowing[j]
      im[j]=0
    }
    for(let size=2;size<=N;size*=2){
      const half=size/2,step=N/size
      for(let base=0;base<N;base+=size){
        for(let j=base,k=0;j<base+half;j++,k+=step){
          const i=j+half
          const a=re[i]*cs[k]-im[i]*sn[k],b=im[i]*cs[k]+re[i]*sn[k]
          re[i]=re[j]-a;im[i]=im[j]-b;re[j]+=a;im[j]+=b
        }
      }
    }
    for(let j=0;j<=HALF;j++)re[j]=Math.sqrt(re[j]*re[j]+im[j]*im[j])
    for(let j=0;j<BANK;j++){
      const {start,weights}=filters[j]
      let amp=0
      for(let k=0;k<weights.length;k++)amp+=weights[k]*re[start+k]
      mel[f*BANK+j]=Math.log1p(1000*amp)
    }
  }
}
