/** Multi-pitch streaming. The width is an upper bound, not an asserted
 * source count. No instrument or singer identity is assigned here. */
import { clamp, smooth } from '../math.ts'
import { HARMONICS as H, SOURCES as N, OPTIONS as K, noteNumber, type Field } from './field.ts'
import { CANDIDATES } from './peaks.ts'
import { resolveCrossings } from './bridges.ts'
import { stage } from './pass.ts'

export interface StreamOptions {
  greedy?:boolean;middle?:boolean;wide?:boolean;causal?:boolean;plain?:boolean;mono?:boolean
  noBridge?:boolean;noMotion?:boolean;noAcceleration?:boolean;noRecovery?:boolean;native?:boolean
}

export interface Strand {
  /** 25 Hz. Candidate index in the original frame, -1 for no observation. */
  sample:Int8Array
  pitch:Float32Array
  /** Local pitch evidence and continuity evidence have different units. */
  presence:Float32Array
  confidence:Float32Array
}

const width=3,span=42
/** One-to-one assignments, including any number of absent observations.
 * Four tones have only 24 assignments, no dense song similarity matrix. */
const choices:number[][][]=[]
for(let n=0;n<=N;n++){
  const out:number[][]=[]
  const visit=(v:number[])=>{
    if(v.length===n){out.push(v);return}
    for(let i=0;i<N;i++)if(!v.includes(i))visit([...v,i])
  }
  visit([])
  choices.push(out)
}

function* prepare(x:Field,tone:Float32Array,opt:StreamOptions){
  const count=x.count
  const indices=new Int32Array(N*count).fill(-1)
  const weights=new Float32Array(N*count)
  const many=new Uint8Array(count)
  const rank=new Float32Array(K),order=new Int8Array(K)
  const {spectrum,frequency:freq,position}=x
  // A virtual fundamental demands persistence. Integer ratios between
  // independent streams briefly admit a common divisor. A few matching
  // bins in such a frame do not yet establish a new lower line.
  const proposal=new Uint8Array(freq.length)
  for(let f=0;f<count;f++){
    if((f&511)===0)yield f/count*.2
    for(let j=0;j<K;j++){
      const i=f*K+j,v=freq[i]
      if(!v||x.strength[i]<.195)continue
      if(j<CANDIDATES&&spectrum[i*H]){proposal[i]=1;continue}
      if(opt.noRecovery||j>=CANDIDATES&&opt.native)continue
      let good=0
      for(let d=Math.max(0,f-6);d<=Math.min(count-1,f+6);d++){
        if(d===f)continue
        for(let l=d*K;l<d*K+K;l++)if(Math.abs(freq[l]-v)<v*(.008+.009*Math.abs(d-f))&&x.strength[l]>.32){
          good++;break
        }
      }
      if(good>=7)proposal[i]=1
    }
  }
  // Keep the strongest independent sets. Harmonic coincidence alone does
  // not veto a competing fundamental. Check non-shared partials or pan.
  for(let f=0;f<count;f++){
    if((f&255)===0)yield .2+.8*f/count
    if(tone[f]<.11)continue
    const base=K*f
    let size=0
    for(let j=0;j<(opt.noRecovery?CANDIDATES:K);j++){
      const i=base+j,hz=freq[i]
      if(!proposal[i]||hz<37||hz>1800||x.strength[i]<.195)continue
      const inferred=j>=CANDIDATES
      let level=.75*Math.min(x.strength[i],1.22)+.25*(inferred?.55:x.energy[i]/255)
      let support=0,odd=0
      for(let d=1;d<H;d++){
        const s=spectrum[H*i+d]
        if(s>71){support++;if(!(d%2))odd++}
      }
      if(inferred&&(!odd||support<3))continue
      if(inferred){
        let near=false
        for(let l=base;l<base+CANDIDATES;l++)if(freq[l]&&Math.abs(freq[l]-hz)<hz*.021&&x.strength[l]>.4)near=true
        if(near)continue
        level*=.82
      }
      let covered=0
      for(let q=0;q<K;q++){
        const l=base+q
        if(!proposal[l]||!freq[l]||freq[l]>hz*.6||x.strength[l]<.32)continue
        const ratio=hz/freq[l],whole=Math.round(ratio)
        if(whole<2||whole>8||Math.abs(ratio-whole)>.04*whole)continue
        const side=position&&!opt.mono?Math.abs(position[i]-position[l])/127:0
        if(side>.30&&q<CANDIDATES&&spectrum[l*H])continue
        let separate=0
        for(let h=2;h<=H;h++){
          if(h%whole&&spectrum[l*H+h-1]>83)separate++
        }
        const duplicate=clamp(x.strength[l]/Math.max(.15,x.strength[i]))*(1-smooth(.021,.04,Math.abs(ratio/whole-1)))
        if(separate||q>=CANDIDATES)covered=Math.max(covered,duplicate)
      }
      level*=1-.88*covered
      if(level<.31)continue
      let at=size++
      while(at&&rank[at-1]<level){rank[at]=rank[at-1];order[at]=order[at-1];at--}
      rank[at]=level;order[at]=j
    }
    const dest=f*N
    for(let j=0;j<size&&many[f]<N;j++){
      const i=base+order[j]
      let close=false
      for(let z=0;z<many[f];z++){
        const a=freq[i],b=freq[indices[dest+z]]
        if(Math.abs(a-b)<.026*b){close=true;break}
      }
      if(close)continue
      const slot=dest+many[f]++
      indices[slot]=i
      weights[slot]=clamp(rank[j]*tone[f])
    }
  }
  // A single-window side lobe, for example on a fast vibrato, is not
  // persuasive evidence of another source. Keep a second peak when a
  // neighbour on either side corroborates it.
  for(let f=0;f<count;f++){
    if(many[f]<2)continue
    let size=0
    for(let j=0;j<many[f];j++){
      const key=N*f+j
      const x=freq[indices[key]]
      let agree=j===0||weights[key]>.83
      for(let d=Math.max(0,f-2);d<=Math.min(count-1,f+2)&&!agree;d++){
        if(d===f)continue
        for(let l=0;l<many[d];l++){
          if(Math.abs(x-freq[indices[d*N+l]])<x*.013){agree=true;break}
        }
      }
      // With FM a broad maximum can split at the extremes. Validate a
      // close pair by requiring a second distinct peak in neighboring
      // windows, not just another observation of the same single tone.
      if(j&&agree){
        for(let l=0;l<size;l++){
          const v=freq[indices[f*N+l]]
          if(Math.abs(x-v)>v*.061)continue
          const center=(x+v)*.5
          let pairs=0
          for(let d=Math.max(0,f-4);d<=Math.min(count-1,f+4);d++){
            if(d===f)continue
            let amount=0
            for(let w=0;w<many[d];w++){
              const hz=freq[indices[N*d+w]]
              if(Math.abs(center-hz)<center*.071)amount++
            }
            if(amount>1)pairs++
          }
          if(pairs<4)agree=false
        }
      }
      if(agree){
        indices[f*N+size]=indices[key]
        weights[f*N+size++]=weights[key]
      }
    }
    many[f]=size
  }
  return {indices,weights,many}
}
type FrameSet=ReturnType<typeof prepare> extends Generator<number,infer R,void>?R:never
function memory(){
  return {pitch:0,hz:0,velocity:0,acceleration:0,age:0,gap:span+1,missing:span+1,
    last:-1,pan:0,weight:0,timbre:new Float32Array(H)}
}
type Memory=ReturnType<typeof memory>
function copy(to:Memory,from:Memory){
  to.hz=from.hz;to.pitch=from.pitch;to.age=from.age
  to.velocity=from.velocity;to.acceleration=from.acceleration
  to.gap=from.gap;to.missing=from.missing;to.last=from.last
  to.pan=from.pan;to.weight=from.weight
  to.timbre.set(from.timbre)
}
function survivor(){
  return {line:Array.from({length:N},memory),cost:0}
}
type Pass={previous:Int32Array,sets:Int32Array,merges:Uint8Array}

/** Bounded second-order sequence search. A state carries pitch velocity,
 * acceleration, recent spectral shape, panorama and time since reliable
 * evidence for each slot. Absence and a temporary unresolved merge are
 * different states. A projection can guide a match but never emit a pitch.
 * A backwards sweep supplies future context for the forward global path. */
function* solve(x:Field,set:FrameSet,opt:StreamOptions,future?:Pass){
  const {indices,many,weights}=set
  const reverse=!future&&!opt.causal&&!opt.greedy
  const beam=opt.greedy?1:opt.middle?5:opt.wide?8:width
  const {frequency:hz,spectrum:env}=x
  const pan=opt.mono?undefined:x.position
  const n=x.count
  const prev=new Uint8Array(n*beam),held=new Uint8Array(n*beam)
  const perm=new Uint8Array(n*beam)
  let a=Array.from({length:beam},survivor),b=Array.from({length:beam},survivor),active=1
  const costs=new Float64Array(beam),parents=new Uint8Array(beam),pick=new Uint8Array(beam)
  const cost=new Float64Array(N*N),mask=new Int8Array(N)
  const overlap=new Uint8Array(beam)
  const pitch=new Float32Array(N),norm=new Float32Array(N)
  const predictions=new Float32Array(N)
  const missing=new Float64Array(N)
  for(let step=0;step<n;step++){
    if((step&127)===0)yield step/n
    const f=reverse?n-step-1:step
    const pf=N*f,k=step*beam,m=many[f],list=choices[m]
    let next=0
    costs.fill(Infinity)
    for(let q=0;q<m;q++){
      const i=indices[pf+q]
      pitch[q]=noteNumber(hz[i])
      let p=0
      for(let h=0;h<H;h++)p+=env[i*H+h]**2
      norm[q]=1/Math.sqrt(Math.max(1,p))
    }
    for(let j=0;j<active;j++){
      const state=a[j]
      let available=0,loss=state.cost,ambiguous=0
      for(let s=0;s<N;s++){
        const old=state.line[s]
        if(old.gap>span){predictions[s]=0;continue}
        available++
        const dt=old.gap+1
        const momentum=opt.noMotion?0:dt*old.velocity
        const bend=opt.noMotion||opt.noAcceleration?0:old.acceleration*Math.min(dt*dt,6)*.5
        predictions[s]=Math.max(1,old.hz+momentum+bend)
      }
      // A single unresolved maximum is allowed to hide two converging
      // predictions. Do not copy its envelope or velocity into both.
      if(m&&available>m){
        for(let q=0;q<m;q++){
          const v=hz[indices[pf+q]]
          let bits=0
          for(let s=0;s<N;s++)if(predictions[s]&&state.line[s].age>=5&&state.line[s].missing<4&&
            Math.abs(predictions[s]-v)<Math.max(11,v*.036))bits|=1<<s
          if((bits&(bits-1))!==0)ambiguous|=bits
        }
      }
      overlap[j]=ambiguous
      for(let s=0;s<N;s++){
        const old=state.line[s],absent=old.gap>span
        const merged=(ambiguous&(1<<s))!==0
        let alone=true
        for(let l=0;l<N;l++)if(l!==s&&state.line[l].missing===0&&
          Math.abs(state.line[l].hz-old.hz)<Math.max(14,.074*old.hz))alone=false
        loss+=missing[s]=old.missing===0&&!merged?.30:0
        for(let q=0;q<m;q++){
          const z=q*N+s,i=indices[pf+q]
          if(absent){cost[z]=.95;continue}
          const dt=old.gap+1,d=Math.abs(pitch[q]-old.pitch)
          const deviation=Math.abs(hz[i]-predictions[s])*17.312/Math.max(35,hz[i])
          const jump=Math.min(.48,.16*d/Math.sqrt(dt))+.16*Math.min(1,d/12)
          const stay=alone&&old.missing===0?1.02*(1-smooth(.67,1.24,d)):0
          const limit=(alone?.49:.11)+.02*Math.max(0,dt-1)
          const slope=opt.noMotion?0:Math.min(1.05,deviation*.28/limit)*Math.min(1,old.age*.18)
          let distance=0
          if(!opt.plain){
            for(let h=0;h<H;h++)distance+=(env[i*H+h]*norm[q]-old.timbre[h])**2
          }
          const side=pan?Math.abs(pan[i]/127-old.pan):0
          const sound=Math.min(.95,distance*.68)+Math.min(.92,side*.95)
          const link=future?.previous[pf+q]??-1
          // The reverse sequence identifies the continuation at the last
          // resolved frame. Keep another choice alive for genuine turns.
          const context=link<0?0:link===old.last?-.21:.12
          cost[z]=(merged?.18:1)*(jump+slope+sound)+context-stay-missing[s]+Math.min(.41,.013*old.missing)
        }
      }
      for(let r=0;r<list.length;r++){
        const line=list[r]
        let value=loss,lastEmpty=-1,ok=true
        for(let q=0;q<m;q++){
          const s=line[q]
          if(!predictions[s]){
            // Distinguishable starts, no permutations of unused names.
            let first=lastEmpty+1
            while(first<N&&predictions[first])first++
            if(s!==first){ok=false;break}
            lastEmpty=first
          }
          value+=cost[q*N+s]
        }
        if(!ok||value>=costs[beam-1])continue
        let at=Math.min(next,beam-1)
        while(at>0&&costs[at-1]>value){
          costs[at]=costs[at-1];parents[at]=parents[at-1];pick[at]=pick[at-1];at--
        }
        costs[at]=value;parents[at]=j;pick[at]=r
        if(next<beam)next++
      }
    }
    for(let j=0;j<next;j++){
      const from=parents[j],out=b[j],used=list[pick[j]]
      prev[k+j]=from;perm[k+j]=pick[j];held[k+j]=overlap[from]
      out.cost=costs[j]-costs[0]
      mask.fill(-1)
      for(let q=0;q<m;q++)mask[used[q]]=q
      for(let s=0;s<N;s++){
        const mem=out.line[s],old=a[from].line[s],q=mask[s]
        copy(mem,old)
        const hiding=(overlap[from]&(1<<s))!==0
        if(q<0||hiding){
          mem.gap++
          if(!hiding)mem.missing++
          if(q>=0)mem.last=pf+q
          if(!m&&mem.missing>4)mem.gap=span+1
          continue
        }
        const i=indices[pf+q]
        const start=old.gap>span||Math.abs(pitch[q]-old.pitch)>Math.max(.85,.16*(old.gap+1))
        const dt=old.gap+1
        const velocity=(hz[i]-old.hz)/dt
        const update=Math.max(.16,1/Math.max(1,old.age))
        mem.age=start?1:Math.min(128,old.age+1)
        mem.velocity=start?0:old.velocity+(velocity-old.velocity)*update
        mem.acceleration=start?0:.62*old.acceleration+.38*(mem.velocity-old.velocity)/dt
        mem.pitch=pitch[q];mem.hz=hz[i];mem.gap=0;mem.missing=0
        mem.last=pf+q
        const rate=start||old.missing>5?1:.17
        mem.pan+=((pan?pan[i]/127:0)-mem.pan)*rate
        mem.weight=weights[pf+q]
        for(let h=0;h<H;h++)mem.timbre[h]+=(env[i*H+h]*norm[q]-mem.timbre[h])*rate
      }
    }
    active=next
    const swap=a;a=b;b=swap
  }
  // Recover the global minimum retained assignment. A reverse pass traces
  // in increasing audio time and emits support for each predecessor.
  const sets=new Int32Array(N*n).fill(-1),merges=new Uint8Array(n)
  const previous=new Int32Array(N*n).fill(-1),last=new Int32Array(N).fill(-1)
  let chosen=0
  for(let step=n-1;step>=0;step--){
    const k=step*beam+chosen,f=reverse?n-1-step:step
    const path=choices[many[f]][perm[k]]
    merges[f]=held[k]
    for(let q=0;q<path.length;q++){
      const hit=N*f+q,s=path[q]
      sets[N*f+s]=hit
      if(last[s]>=0&&Math.abs(last[s]-hit)<=N*span)previous[hit]=last[s]
      last[s]=hit
    }
    chosen=prev[k]
  }
  return {sets,previous,merges}
}

export function* streamSteps(x:Field,tone:Float32Array,opt:StreamOptions={}){
  const n=x.count
  const set=yield* stage(prepare(x,tone,opt),0,.15)
  const future=opt.greedy||opt.causal?undefined:yield* stage(solve(x,set,opt),.15,.52)
  const path=yield* stage(solve(x,set,opt,future),.52,.95)
  const lines=Array.from({length:N},():Strand=>({
    sample:new Int8Array(n).fill(-1),pitch:new Float32Array(n),
    presence:new Float32Array(n),confidence:new Float32Array(n)
  }))
  const last=new Int32Array(N).fill(-1)
  for(let f=0;f<n;f++){
    if((f&511)===0)yield .95+.02*f/n
    for(let s=0;s<N;s++){
      const h=path.sets[N*f+s]
      if(h<0)continue
      const i=set.indices[h],v=lines[s]
      const same=future&&future.previous[h]===last[s]
      const merged=(path.merges[f]&(1<<s))!==0
      const evidence=set.weights[h]
      v.pitch[f]=noteNumber(x.frequency[i])
      v.sample[f]=i-f*K
      v.presence[f]=evidence
      v.confidence[f]=clamp((.26+.73*evidence)*(merged?.35:same?1:.56))
      last[s]=h
    }
  }
  if(future&&!opt.noMotion&&!opt.noBridge)yield* stage(resolveCrossings(lines,x,opt),.97,1)
  return lines
}
