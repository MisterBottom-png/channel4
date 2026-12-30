import { run, stage } from './pass.ts'
import { clamp, lerp, smooth } from '../math.ts'
import { blur } from './curves.ts'
import { CANDIDATES as K, type Peaks } from './peaks.ts'

export const TONE_HZ=25
const STATES=K+1
export interface Line {
  /** Fractional semitones, 69 at 440 Hz, zero at a rest. */
  pitch:Float32Array; presence:Float32Array
  /** Change across a centred 1.12 s window. */
  direction:Float32Array
}

function near(p:Peaks,i:number,x:number,tolerance:number){
  const k=i*K
  let nearest=-1
  for(let j=k;j<k+K&&p.support[j];j++){
    const d=Math.abs(x-p.pitch[j])
    if(d<tolerance){tolerance=d;nearest=j}
  }
  return nearest
}

/** Longer context distinguishes a pedal tone from a quieter moving
 * partner. Test presence at both short and long delays. Pitch alone
 * cannot distinguish a held chord from a recurring performance. */
function* movement(p:Peaks){
  const motion=new Float32Array(p.pitch.length)
  const rest=new Float32Array(p.pitch.length)
  for(let k=0;k<p.pitch.length;k++){
    if((k&1023)===0)yield k/p.pitch.length
    const x=p.pitch[k]
    if(!x)continue
    const i=Math.floor(k/K)
    let held=0,total=0
    for(let d=-36;d<=36;d+=9){
      if(!d||i+d<0||i+d>=p.tone.length)continue
      const j=near(p,i+d,x,.30)
      if(j>=0){
        const r=p.magnitude[j]/Math.max(1e-6,p.magnitude[k])
        held+=Math.min(1,1.9*Math.min(r,1/r))
      }
      total++
    }
    const a=near(p,i-5,x,2.4),b=near(p,i+5,x,2.4)
    if(a>=0&&b>=0){
      const shift=Math.abs(p.pitch[b]-p.pitch[a])
      const bend=Math.abs(p.pitch[b]+p.pitch[a]-2*x)
      motion[k]=smooth(.14,.46,shift)*(1-smooth(.22,.91,bend))
    }
    rest[k]=smooth(.49,.92,held/Math.max(1,total))
  }
  return {motion,rest}
}
type Direction='lead'|'low'|'other'
function* track(p:Peaks,value:Float32Array,kind:Direction,blocked?:Float32Array){
  const frames=p.tone.length,low=kind==='low'
  const back=new Uint8Array(frames*STATES)
  let a=new Float64Array(STATES),b=a.slice()
  const gate=low?.32:kind==='lead'?.28:.34
  for(let i=0;i<frames;i++){
    if((i&255)===0)yield i/frames
    const k=i*K
    for(let j=0;j<=K;j++){
      const x=j===K?0:p.pitch[k+j]
      if(j!==K&&(!x||!value[k+j]||blocked&&Math.abs(x-blocked[i])<.58)){
        b[j]=-Infinity;continue
      }
      // An explicit rest competes with each path. No low or zero pitch
      // is added to the direction estimate when the evidence ends.
      const reward=j===K?0:value[k+j]*p.tone[i]-gate
      let best=-Infinity,winner=K
      for(let z=0;z<=K;z++){
        if(a[z]===-Infinity)continue
        const y=z===K||i===0?0:p.pitch[k-K+z]
        const d=Math.abs(y-x)
        const cost=!i?0:!x||!y?x===y?0:.34:
          .26*Math.min(1,d/.82)+.23*Math.min(1,d/5)+.19*Math.min(1,d/13)+
          (d>11.45&&d<12.55?.17:0)
        if(a[z]-cost>best){best=a[z]-cost;winner=z}
      }
      b[j]=best+reward
      back[i*STATES+j]=winner
    }
    const t=a;a=b;b=t
  }
  const pitch=new Float32Array(frames),presence=pitch.slice()
  let state=a.indexOf(Math.max(...a))
  for(let i=frames-1;i>=0;i--){
    if(state!==K){
      const k=i*K+state
      const support=value[k]
      const strength=p.tone[i]*clamp(.24+support*.94)
      if(strength>.19){
        pitch[i]=p.pitch[k]
        presence[i]=strength
      }
    }
    state=back[i*STATES+state]
  }
  return {pitch,presence}
}

export function direction(pitch:Float32Array,presence:Float32Array) {
  const values=new Float32Array(pitch.length)
  for(let i=0;i<values.length;i++){
    let left=0,right=0,l=0,r=0
    for(let j=Math.max(0,i-14);j<=Math.min(values.length-1,i+14);j++){
      const w=presence[j]
      if(j<=i){left+=w*pitch[j];l+=w}
      if(j>=i){right+=w*pitch[j];r+=w}
    }
    if(l>1.8&&r>1.8)values[i]=Math.tanh((right/r-left/l)/4.3)*clamp(Math.min(l,r)/5)
  }
  return blur(values,1)
}

/** A soft register vote provides a second direction estimate in
 * counterpoint. It cannot change or create the measured pitch. */
export function* voiceSteps(p:Peaks,variant:'path'|'motion'|'blend'|'register'|'ridge'|'harmony'|'string'|'track'='track'){
  const tilt=variant==='ridge'||variant==='string'||variant==='track'
  const reject=variant==='harmony'||variant==='string'||variant==='track'
  const soften=variant==='register'||variant==='blend'
  const n=p.tone.length,{motion,rest}=yield* stage(movement(p),0,.22)
  const lead=new Float32Array(n*K),low=lead.slice(),other=lead.slice()
  const upper=new Float32Array(soften?n:0)
  const reliability=upper.slice()
  const chroma=new Float32Array(n*12)
  for(let i=0;i<n;i++){
    if((i&127)===0)yield .22+.46*i/n
    const k=i*K,ref=p.support[k]
    if(!ref)continue
    let level=0,count=0,all=0
    const competition=clamp(p.support[k+1]/ref*2)
    for(let j=k;j<k+K&&p.pitch[j];j++){
      const x=p.pitch[j],v=p.support[j]/ref
      const relative=clamp((v-.12)/.88)
      const held=variant==='path'?0:rest[j]*competition
      const moving=variant==='path'?0:motion[j]
      let related=0
      if(reject&&j!==k){
        // An upper peak is less independent if it appears at the same
        // instant and changes in lockstep with a strong lower peak.
        for(let l=k;l<j;l++){
          if(p.pitch[l]>=x)continue
          const multiple=2**((x-p.pitch[l])/12),whole=Math.round(multiple)
          if(whole<2||whole>8||Math.abs(multiple/whole-1)>.021)continue
          const ratio=p.magnitude[j]/Math.max(p.magnitude[l],1e-6)
          let mass=0
          for(const gap of [-3,-1,1,3]){
            const a=near(p,i+gap,x,.34),b=near(p,i+gap,p.pitch[l],.34)
            if(a<0&&b<0)mass+=.56
            if(a<0||b<0)continue
            const r=p.magnitude[a]/Math.max(1e-7,p.magnitude[b])
            mass+=clamp(1.3-Math.abs(Math.log(Math.max(.01,r/ratio))))
          }
          // A moving voice can cross the harmonic series of a held
          // note. They are independent unless their trajectories agree.
          const different=Math.max(Math.abs(rest[j]-rest[l]),Math.abs(motion[j]-motion[l]))
          related=Math.max(related,mass*.25*(1-smooth(.18,.68,different)))
        }
      }
      const pitchWeight=tilt?.27+.29*smooth(38,57,x)+.68*smooth(47,83,x):
        .42+.31*smooth(38,59,x)+.36*smooth(53,78,x)
      const penalty=1-.57*smooth(83,95,x)
      const solo=1-.72*held
      const activity=.29*moving+.04*Math.max(0,1.0-rest[j])
      const influence=variant==='track'?Math.pow(relative,.35):Math.sqrt(relative)
      lead[j]=(influence*pitchWeight*solo+activity)*penalty*(1-.79*related)
      other[j]=Math.sqrt(relative)
      low[j]=Math.sqrt(relative)*(1-smooth(47,60,x))*(1.1-.25*smooth(32,50,x))
      if(soften){
        const weight=Math.pow(relative,1.38)*Math.pow(2,(Math.min(x,84)-69)/7.0)*
          penalty*penalty*solo*solo*(1+moving*.6)
        level+=weight*x;count+=weight
      }
      const tone=x-p.tuning
      const f=Math.floor(tone),pc=f%12
      const s=relative**1.65
      chroma[12*i+pc]+=s*(1+f-tone)
      chroma[12*i+(pc+1)%12]+=s*(tone-f)
      all+=s
    }
    if(all)for(let j=i*12;j<i*12+12;j++)chroma[j]/=all
    if(count){
      upper[i]=level/count
      reliability[i]=p.tone[i]
    }
  }
  const melody=yield* stage(track(p,lead,'lead'),.68,.78)
  const bass=yield* stage(track(p,low,'low'),.78,.88)
  const rival=yield* stage(track(p,other,'other',melody.pitch),.88,.98)
  const trend=direction(melody.pitch,melody.presence)
  const register=direction(upper,reliability)
  const mix=variant==='register'?1:variant==='blend'?.58:0
  if(mix)for(let i=0;i<n;i++){
    const j=near(p,i,melody.pitch[i],.20)
    const gliding=j>=0?motion[j]:0
    trend[i]=lerp(trend[i],register[i],variant==='register'?mix:mix*(1-gliding))
  }
  return {lead:{...melody,direction:trend},bass:{...bass,direction:direction(bass.pitch,bass.presence)},
    rival:{...rival,direction:direction(rival.pitch,rival.presence)},chroma}
}

/** Interpolate two valid frames only. Keep the nearest rest at a gap.
 * Extends exactly over the corresponding original 100 Hz samples. */
export function extend(a:Float32Array,n:number,pitch=false){
  const out=new Float32Array(n)
  for(let i=0;i<n;i++){
    const x=i*.25,j=Math.floor(x)
    const u=a[Math.min(j,a.length-1)],v=a[Math.min(j+1,a.length-1)]
    out[i]=pitch&&(!u||!v)?x-j<.5?u:v:lerp(u,v,x-j)
  }
  return out
}

export function voices(...params:Parameters<typeof voiceSteps>){return run(voiceSteps(...params))}
