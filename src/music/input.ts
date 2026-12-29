import { clamp, lerp, TAU } from '../math.ts'

/** Decode at 48 kHz, then decimate a copy for analysis. Symmetric windowed
 * sinc FIR, centred at each output sample to avoid delaying the beat grid. */
const HALF=24
const taps=Float64Array.from({length:HALF+1},(_,i)=>{
  const x=TAU*5625/48000
  const w=.42+.5*Math.cos(Math.PI*i/HALF)+.08*Math.cos(TAU*i/HALF)
  return (i===0?x:Math.sin(x*i)/i)*w/Math.PI
})
const sum=taps.reduce((s,v)=>s+2*v,0)-taps[0]
for(let i=0;i<taps.length;i++)taps[i]/=sum

/** Downmix without cancelling phase-inverted stereo content. Use a single
 * channel through highly anti-correlated regions with a short crossfade. */
export function mono48k(left:Float32Array,right:Float32Array=left,padding=0) {
  const n=left.length
  const mono=new Float32Array(n+2*padding)
  if(left===right)mono.set(left,padding)
  else {
    const block=12000
    let last=.5
    for(let i=0;i<n;i+=block){
      const end=Math.min(n,i+block)
      let ll=0,rr=0,lr=0
      for(let j=i;j<end;j+=5){
        ll+=left[j]*left[j]
        rr+=right[j]*right[j]
        lr+=left[j]*right[j]
      }
      const correlation=lr/Math.sqrt(ll*rr+1e-14)
      const amount=clamp((-correlation-.57)*3.1)
      const target=.5+.5*amount
      for(let j=i;j<end;j++){
        const w=i===0?target:lerp(last,target,clamp((j-i)/960))
        mono[j+padding]=lerp(right[j],left[j],w)
      }
      last=target
    }
  }
  return mono
}

export function mono12k(left:Float32Array,right:Float32Array=left) {
  const n=left.length
  const mono=mono48k(left,right,HALF)
  const pcm=new Float32Array(Math.floor(n/4))
  for(let i=0,k=HALF;i<pcm.length;i++,k+=4){
    let value=taps[0]*mono[k]
    for(let j=1;j<=HALF;j++)value+=taps[j]*(mono[k-j]+mono[k+j])
    pcm[i]=Number.isFinite(value)?value:0
  }
  return pcm
}
