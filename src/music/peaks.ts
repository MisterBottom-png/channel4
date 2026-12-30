/** Observation stage. Share the existing centred 2048-point transform.
 * Only five magnitude rows are live. No phase or isolated audio leaves
 * the transform. A mask weight estimates dominance, not instrumentation. */
import { clamp, smooth, TAU } from '../math.ts'

export const CANDIDATES=9
export interface Peaks {
  /** Frame-major, K candidate slots. Zero means absent. */
  pitch:Float32Array; support:Float32Array; magnitude:Float32Array
  /** One value per 25 Hz frame. Fractions of squared spectral magnitude. */
  steady:Float32Array; attack:Float32Array; residue:Float32Array
  /** Concentration and power. */
  tone:Float32Array; maximum:Float32Array
  tuning:number; tuningStrength:number
}

function median5(a:number,b:number,c:number,d:number,e:number){
  // Sort two pairs. The smallest lower and largest upper bound cannot
  // be the median. Compare the remaining two with the fifth value.
  const lo=Math.max(Math.min(a,b),Math.min(c,d))
  const hi=Math.min(Math.max(a,b),Math.max(c,d))
  return Math.max(Math.min(lo,hi),Math.min(e,Math.max(lo,hi)))
}

/** Borrowed scratch views expire after observe returns. No extra notch
 * can feed back into the original beat, key or single-path observations. */
export type ObservePeaks=(i:number,mag:Float32Array,locations:Float32Array,
  levels:Float32Array,pitch:Float32Array,support:Float32Array,magnitude:Float32Array,top:number,tone:number)=>void

export function peakBank(n:number,rate:number,size=2048,observe?:ObservePeaks){
  const k=size/2,step=rate/size
  const frames=Array.from({length:5},()=>new Float32Array(k))
  const harmonic=new Float32Array(k),scale=new Float32Array(k)
  const maxima=new Float32Array(k),notes=new Float32Array(k)
  const pitches=new Float32Array(n*CANDIDATES)
  const support=new Float32Array(pitches.length),magnitude=new Float32Array(pitches.length)
  const steady=new Float32Array(n),attack=steady.slice(),residue=steady.slice()
  const tone=steady.slice(),maximum=steady.slice()
  let tx=0,ty=0,w=0
  const cut=Math.min(k-2,Math.ceil(2050/step))
  // Local whitening bands on a log-frequency axis.
  const band=new Uint8Array(k)
  for(let i=0;i<k;i++)band[i]=Math.floor(4*Math.log2(1+i*step/78))
  const floor=new Float32Array(band[k-1]+1)

  const row=(i:number)=>frames[Math.max(0,Math.min(n-1,i))%5]
  function take(i:number){
    const l=row(i-2),a=row(i-1),m=row(i),b=row(i+1),r=row(i+2)
    let e=0,h=0,p=0,top=0
    floor.fill(0)
    for(let j=3;j<k-2;j++){
      const v=m[j],energy=v*v
      const time=median5(l[j],a[j],v,b[j],r[j])
      const freq=median5(m[j-2],m[j-1],v,m[j+1],m[j+2])
      // A soft intersection goes to the residual. Keep the unmasked mix
      // for transient or sliding peaks with weak fixed-bin persistence.
      const den=time*time+freq*freq+.85*time*freq+1e-14
      harmonic[j]=time*time/den
      e+=energy;h+=energy*harmonic[j];p+=energy*freq*freq/den
      top=Math.max(top,v)
      floor[band[j]]=Math.max(v,floor[band[j]])
    }
    maximum[i]=top
    if(top<.000035)return
    steady[i]=h/e
    attack[i]=p/e
    residue[i]=clamp(1-(h+p)/e)
    const threshold=Math.max(.000027,top*.024)
    maxima.fill(0)
    let peakPower=0
    for(let j=4;j<k-2;j++){
      const v=m[j]
      if(v<threshold||v<=m[j-1]||v<m[j+1])continue
      peakPower+=v*v
      const x=Math.log(Math.max(1e-6,m[j-1]/v))
      const y=Math.log(Math.max(1e-6,m[j+1]/v))
      const drift=clamp(.5*(x-y)/(x+y||1),-.5,.5)
      const hz=step*(j+drift)
      const note=69+12*Math.log2(hz/440)
      const amp=v*Math.exp(-.25*(x-y)*drift)
      const white=Math.sqrt(amp/(top*.59+.41*floor[band[j]]))
      scale[j]=white
      notes[j]=note
      maxima[j]=j+drift
      if(hz>95&&hz<1250&&amp>.14*top&&harmonic[j]>.18){
        const vote=harmonic[j]*amp/top
        tx+=Math.cos(note*TAU)*vote;ty+=Math.sin(note*TAU)*vote;w+=vote
      }
    }
    // Noise can have many sharp random local maxima. Require power
    // concentration as well as a large fraction of energy on peaks.
    const sparse=smooth(.009,.034,top*top/(e+1e-12))
    tone[i]=sparse*clamp((peakPower/(e+1e-10)-.115)*2.65)*clamp(top/.0015)
    if(tone[i]<.015){
      observe?.(i,m,maxima,scale,pitches,support,magnitude,top,tone[i])
      return
    }
    const base=i*CANDIDATES
    function propose(note:number,vote:number,power:number){
      let at=base+CANDIDATES-1
      if(vote<=support[at])return
      while(at>base&&vote>support[at-1]){
        support[at]=support[at-1];pitches[at]=pitches[at-1];magnitude[at]=magnitude[at-1];at--
      }
      support[at]=vote
      pitches[at]=note
      magnitude[at]=power
    }
    function part(f:number){
      const j=Math.round(f)
      if(j<4||j>=k-2||!maxima[j]||Math.abs(maxima[j]-f)>.23+.004*f)return 0
      return scale[j]
    }
    for(let j=4;j<cut;j++){
      const bin=maxima[j]
      if(!bin||bin*step<37)continue
      let stack=0,partial=0,partners=0
      // An absent fundamental needs at least two coprime upper
      // partials beyond the strong second, at interpolated frequencies.
      // No audio or missing pitched samples are reconstructed.
      const sub=bin*.5
      if(sub*step>=42&&scale[j]>.54&&!part(sub)){
        const third=part(3*sub),odd=Math.max(part(5*sub),part(7*sub))
        if(third>.41&&odd>.33){
          const value=(scale[j]+.61*third+.42*odd)*.88
          propose(notes[j]-12,value,m[j]*.5)
          partial=.88
        }
      }
      // Harmonic support uses an interpolated peak test. The tolerance
      // grows slowly at high frequencies to allow mild inharmonicity.
      for(let d=2;d<=9;d++){
        const f=bin*d
        if(f>=k-2)break
        const c=Math.round(f),width=.58+.009*f
        let hit=0
        for(let z=Math.max(4,c-1);z<=Math.min(k-3,c+1);z++){
          const delta=Math.abs(maxima[z]-f)
          if(maxima[z]&&delta<width)hit=Math.max(hit,scale[z]*(1-.55*delta/width))
        }
        stack+=hit/d
        if(hit>.23)partners++
      }
      for(let d=2;d<=7;d++){
        const k=Math.round(bin/d)
        if(k<4)break
        if(!maxima[k]||maxima[k]*step<38)continue
        const error=Math.abs(maxima[k]*d-bin)
        const width=.38+.008*bin
        if(error<width){
          const rival=scale[k]/Math.max(.15,scale[j])
          // Prefer the fundamental when the lower peak has its own
          // non-shared harmonic and cannot be explained by this peak.
          const different=d===2?3:2
          if(rival>.49&&part(maxima[k]*different)>.51)partial=Math.max(partial,.86)
          partial=Math.max(partial,clamp((rival-.47)*1.3)*(1-.55*error/width))
        }
      }
      const vote=(scale[j]+.61*stack)*(.79+.21*harmonic[j])*
        (1-.75*partial/(1+.43*partners))
      propose(notes[j],vote,m[j])
    }
    observe?.(i,m,maxima,scale,pitches,support,magnitude,top,tone[i])
  }
  return {
    add(i:number,mag:Float32Array){
      frames[i%5].set(mag)
      if(i>=2)take(i-2)
    },
    finish():Peaks{
      for(let i=Math.max(0,n-2);i<n;i++)take(i)
      const tuningStrength=w>0?Math.hypot(tx,ty)/w:0
      const tuning=tuningStrength>.26?Math.atan2(ty,tx)/TAU:0
      return {pitch:pitches,magnitude,support,tone,maximum,steady,attack,residue,tuning,tuningStrength}
    }
  }
}
