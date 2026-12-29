import { clamp, TAU } from '../math.ts'
import { blur, cosine, HZ, mean, percentile, peak } from './curves.ts'
import type { Features } from './features.ts'
import { SPECTRA_PER_SECOND } from '../spectrum.ts'

type Grid={at:(i:number)=>number;certainty:(i:number)=>number}
export interface Evidence {map:Grid;support:Float32Array}

/** Phase evidence from *changes across the spectrum*. A syncopated kick
 * or picked bass can be louder than the beat carried by the ensemble. */
function ensemble(f:Features,support:Float32Array){
  const body=support.map((q,i)=>{
    const rise=(v:Float32Array,r=4,p=4)=>Math.max(0,
      v[Math.min(v.length-1,i+r)]-v[Math.max(0,i-p)])
    return .14*q+.16*rise(f.bass)+.95*rise(f.sparkle,2,4)+.61*rise(f.mids,2,4)+
      .48*rise(f.loudness,2,3)+1.9*f.flux[i]+.37*rise(f.flux,0,6)
  })
  const baseline=blur(body.map(v=>v*v),166)
  return body.map((v,i)=>Math.min(4.5,v/(.05+Math.sqrt(baseline[i]))))
}

/** Complex response of a novelty curve at a candidate pulse frequency.
 * Use an oscillator recurrence to avoid a trig call for each audio frame. */
function resonance(signal:Float32Array,bpm:number,rate=HZ){
  const omega=TAU*bpm/(60*rate)
  const c=Math.cos(omega),s=Math.sin(omega)
  let x=0,y=0,u=1,v=0,w=0
  for(let i=0;i<signal.length;i++){
    const a=signal[i]
    x+=a*u;y+=a*v;w+=a*a
    const next=u*c-v*s
    v=v*c+u*s;u=next
  }
  return {bpm,level:Math.hypot(x,y)/Math.sqrt(w*signal.length+1e-10),
    phase:Math.atan2(y,x)*HZ/(omega*rate)}
}
function tune(signal:Float32Array,lo:number,hi:number,rate=HZ) {
  let best={bpm:0,level:0,phase:0}
  const step=Math.max(.07,(hi-lo)/900,rate*60/(signal.length*5))
  for(let b=lo;b<=hi;b+=step) {
    const next=resonance(signal,b,rate)
    if(next.level>best.level)best=next
  }
  return best
}
function centered(x:Float32Array,radius:number) {
  const local=blur(x,radius)
  return x.map((a,i)=>a-local[i])
}

function tonalClock(f:Features,field:Float32Array):Evidence|undefined {
  const rate=SPECTRA_PER_SECOND
  const n=f.chroma.length/12
  const values=Float32Array.from({length:n},(_,i)=>{
    const a=clamp(i-2,0,n-1),b=clamp(i+2,0,n-1)
    return 1-cosine(f.chroma.subarray(12*a,12*a+12),f.chroma.subarray(12*b,12*b+12))
  })
  const tonal=centered(values,20)
  const flux=centered(f.flux,80)
  // Search the slow octave separately. Keep the resolution of the main
  // scan and demand stronger evidence than a long harmonic of the pulse.
  const fast=tune(tonal,54,208,rate),slow=tune(tonal,28,54,rate)
  const main=slow.level>1.14*fast.level?slow:fast
  if(main.level<.143)return
  const support=tune(flux,main.bpm-1.6,main.bpm+1.6)
  if(support.level<.132)return
  const p=60*HZ/main.bpm
  const quality=clamp((main.level+support.level-.24)*2.12,.15,.78)
  // Follow the moving note onsets through legato, even if the brightest
  // partial is sustained. Phase is a weak prior, not a quantization step.
  // Demodulate tonal novelty against the broad tempo estimate. A moving
  // phase follows rubato and ritardando without chasing every passing note.
  const radius=Math.round(p*rate/HZ*2.35)
  const angle=(k:number)=>(k*HZ/rate-main.phase)*TAU/p
  const x=blur(tonal.map((a,i)=>a*Math.cos(angle(i))),radius)
  const y=blur(tonal.map((a,i)=>a*Math.sin(angle(i))),radius)
  const rms=blur(tonal.map(a=>a*a),radius)
  const offsets=x.map((v,k)=>{
    const coherence=Math.hypot(v,y[k])/Math.sqrt(rms[k]+1e-6)
    return Math.atan2(y[k],v)/TAU*clamp(2.94*coherence,0,.92)
  })
  const evidence=field.map((a,i)=>{
    const k=clamp(Math.round(i*rate/HZ),0,n-1)
    const phase=(i-main.phase)/p-offsets[k]
    return .37*a+1.29*values[k]+.55*Math.exp(-52*(phase-Math.round(phase))**2)
  })
  return {support:evidence,map:{at:()=>p,certainty:()=>quality}}
}

/** Fold the recording into candidate phases and select a fractional tempo
 * by the concentration of support, retaining the actual onset timing later. */
function fold(field:Float32Array,guess:number){
  const bins=36
  const width=Math.max(guess*.009,1.2)
  const res=Math.max(6*HZ/field.length,width/156)
  const hist=new Float64Array(bins)
  const scale=mean(field)
  let best=0,phase=0,step=0
  for(let bpm=guess-width;bpm<guess+width;bpm+=res){
    const p=60*HZ/bpm
    hist.fill(0)
    for(let i=0;i<field.length;i++){
      const x=i/p
      const u=(x-Math.floor(x))*bins
      const j=u|0
      hist[j]+=field[i]*(1-u+j)
      hist[(j+1)%bins]+=field[i]*(u-j)
    }
    const weights=Array.from({length:8},(_,j)=>Math.exp(-((j*p/bins)**2)/9))
    const ref=scale*field.length/bins*(2*weights.reduce((a,b)=>a+b)-1)+1e-8
    for(let i=0;i<bins;i++){
      let v=hist[i]
      for(let j=1;j<=7;j++)v+=weights[j]*(hist[(i+j)%bins]+hist[(i-j+bins)%bins])
      if(v/ref>best){
        best=v/ref
        phase=i/bins*p
        step=p
      }
    }
  }
  return {step,phase,concentration:best}
}

/** An odd number of internal divisions can make the strongest autocorrelation
 * a half-bar (five subdivisions in two slow pulses, for instance). Demand
 * support for the subdivision, its neighbours and a slower repeating accent. */
function subdivision(data:Float32Array,bpm:number,frames:number[]) {
  if(bpm>86)return
  const env=centered(data,80)
  const partials=[0]
  for(let k=1;k<=7;k++)partials.push(tune(env,k*bpm-1.38,k*bpm+1.38).level)
  for(const n of [5,7]){
    const target=bpm*n/2
    if(target>224)continue
    const common=Math.max(partials[2],partials[3])
    if(partials[n]<Math.max(.171,.87*common,1.19*partials[1])||
      partials[n-1]>.8*partials[n]||partials[2]<.095||partials[3]<.075)continue
    const speed=tune(env,bpm*n-1.38,bpm*n+1.38).bpm/2
    const step=60*HZ/speed
    // Pick which alternating anchor agrees with the strongest bar openings.
    const parity=[0,0]
    for(let i=0;i<frames.length;i++){
      const t=Math.round(frames[i])
      parity[i%2]+=data[t]*(i===0?2:1)
    }
    const base=parity[0]>=parity[1]?0:1
    let x=0,y=0
    for(let j=base;j<frames.length;j+=2){
      x+=Math.cos(frames[j]*TAU/step)
      y+=Math.sin(frames[j]*TAU/step)
    }
    return {step,phase:Math.atan2(y,x)*step/TAU,concentration:1.75}
  }
}

/** The dominant autocorrelation can switch from small subdivisions to a
 * grouped bass figure without the musicians changing tempo. Only bridge a
 * rational change when the faster phase is independently audible on both
 * sides. An accelerando or an edit with a different clock stays adaptive. */
function commonSubdivision(field:Float32Array,frames:number[],initial:Evidence,rates:number[],fast:number,slow:number){
  const ratio=fast/slow,parts=Math.round(2*ratio)
  if(parts<3||parts>12||Math.abs(ratio-parts/2)>.045)return
  const byRate=(target:number)=>rates.map((v,i)=>Math.abs(v/target-1)<.026?frames[i]:-1).filter(t=>t>=0)
  const upper=byRate(fast),lower=byRate(slow)
  if(upper.length<11||lower.length<6||upper.length+lower.length<frames.length*.84)return
  const lock=fold(field,fast)
  const {step}=lock
  // Circular mean on the fast part determines pickup. A bass pattern on
  // a half-integer cycle can fall alternately on and between these pulses.
  let x=0,y=0
  for(const t of upper){x+=Math.cos(TAU*t/step);y+=Math.sin(TAU*t/step)}
  if(Math.hypot(x,y)<.76*upper.length)return
  const phase=Math.atan2(y,x)*step/TAU
  let sum=0,interleaved=0,n=0,hits=0
  const {map,support}=initial
  for(let t=phase;t<field.length;t+=step){
    if(t<0||Math.abs(map.at(t)/step-ratio)>.105)continue
    const width=Math.min(.042,step/HZ*.14)
    const a=peak(support,t/HZ,width,width)
    const b=peak(support,(t+.5*step)/HZ,width,width)
    sum+=a;interleaved+=b;n++
    if(a>.33)hits++
  }
  if(n<9||hits<n*.55||sum<Math.max(.49*n,.77*interleaved))return
  const enhanced=field.map((a,i)=>{
    const u=(i-phase)/step
    return support[i]+.18*a+2.7*Math.exp(-((u-Math.round(u))**2)*step*step/21)
  })
  return {support:enhanced,map:{at:()=>step,certainty:map.certainty}}
}

/** Reconcile coherent pulse levels and phases, keeping the local tracker
 * for variable tempos. A recording only qualifies for phase locking when
 * most local pulse estimates agree and the spectrum confirms a precise clock. */
export function corroborate(f:Features,frames:number[],initial:Evidence):Evidence {
  if(f.duration<11)return initial
  const {map,support}=initial
  const field=ensemble(f,support)
  const quality=mean(frames.map(t=>map.certainty(t)))
  if(quality<.155)return tonalClock(f,field)??initial
  const rates=frames.map(t=>60*HZ/map.at(t))
  const slow=percentile(rates,.12),fast=percentile(rates,.88)
  const octave=Math.abs(fast/slow-2)<.046
  if(!octave&&fast/slow>1.038)return commonSubdivision(field,frames,initial,rates,fast,slow)??initial
  const inlier=rates.filter(b=>Math.abs(b/fast-1)<.038)
  if(inlier.length<rates.length*(octave?.20:.915))return initial
  const guess=percentile(inlier,.5)
  const odd=subdivision(field,guess,frames)
  const lock=odd??fold(field,guess)
  if(lock.concentration<1.325)return initial
  const {step}=lock
  const offset=lock.phase+(odd?0:.87)
  const boost=clamp((lock.concentration-1)*3.25,1.58,2.95)
  // An octave choice should have actual attacks in the quieter region too.
  if(octave){
    let weak=0,strong=0,count=0
    for(let i=offset;i<field.length-step;i+=step*2){
      if(map.at(i)<1.7*step)continue
      const a=field[Math.round(i)]||0,b=field[Math.round(i+step)]||0
      weak+=Math.min(a,b);strong+=Math.max(a,b);count++
    }
    if(count<4||weak<.32*strong)return initial
  }
  // A soft global clock can bridge syncopation. Release its phase when
  // a half-time section consistently articulates the competing subdivision.
  // This also permits a live drum pickup to shift the tempo of the intro.
  const gate=new Float32Array(Math.ceil(field.length/step)+3).fill(1)
  if(octave){
    const hits=support.map((a,i)=>a+.23*field[i])
    for(let i=0;i<gate.length;i++){
      const t=offset+i*step
      if(map.at(t)<step*1.56)continue
      let aligned=0,alternative=0
      const w=Math.min(.073,step/HZ*.158)
      for(let j=-4;j<=4;j++){
        const at=t+j*step
        if(at<0||at>=hits.length)continue
        aligned+=peak(hits,at/HZ,w,w)
        alternative+=peak(hits,(at+step*.5)/HZ,w,w)
      }
      gate[i]=clamp((aligned/(alternative+.001)-.62)/.28)
    }
  }
  const aligned=support.map((v,i)=>{
    const phase=(i-offset)/step
    const prior=Math.exp(-(((phase-Math.round(phase))*step)**2)/23)
    return v+.23*field[i]+boost*prior*gate[Math.max(0,Math.round(phase))]
  })
  return {support:aligned,map:{at:()=>step,certainty:map.certainty}}
}
