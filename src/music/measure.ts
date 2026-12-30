import { run, stage } from './pass.ts'
import { clamp, lerp } from '../math.ts'
import { BANDS, SPECTRA_PER_SECOND } from '../spectrum.ts'
import { average, cosine, HZ, indexAt, mean, peak, percentile } from './curves.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import { context, STRIP, type Context } from './context.ts'

import type { Evidence } from './beat-model.ts'
import { barPosterior, localProbability } from './tracker.ts'

export interface Meter {
  numerator:number
  denominator:4|8
  /** Length on the tracked pulse grid. A bar may end between two pulses. */
  pulses:number
  /** Group sizes in units of the estimated denominator. */
  groups:number[]
  confidence:number
}
export interface Bar {
  start:number
  end:number
  beat:number
  meter:Meter
}
export interface Measures {
  accent:Float32Array
  downbeats:Float32Array
  bars:Bar[]
  meter:Meter|null
}

export function chromaAt(f:Features,start:number,end:number) {
  const scale=SPECTRA_PER_SECOND
  const lo=clamp(Math.round(start*scale),0,f.chroma.length/12-1)
  const hi=clamp(Math.round(end*scale),lo+1,f.chroma.length/12)
  const profile=new Float32Array(12)
  for(let i=lo;i<hi;i++)for(let j=0;j<12;j++)profile[j]+=f.chroma[i*12+j]/(hi-lo)
  return profile
}

function moment(f:Features,t:number,p:number){
  const window=clamp(p*.32,.085,.20)
  const rise=average(f.bass,t,t+window)-average(f.bass,t-window,t)
  const voiced=average(f.voicing,t-window*2,t+window*2)
  const chord=(1-cosine(chromaAt(f,t-window*2,t-.04),chromaAt(f,t+.04,t+window*2)))*voiced
  let level=0
  for(let i=Math.max(0,Math.round((t-.03)*HZ));i<Math.min(f.loudness.length,Math.round((t+window)*HZ));i++){
    level+=f.loudness[i]*f.loudness[i]
  }
  const bass=average(f.bass,t-.012,t+window)
  const onset=peak(f.onset,t,.047,.046)
  const treble=average(f.sparkle,t-.012,t+window)
  const volume=Math.sqrt(level/((.03+window)*HZ))
  const harmony=voiced*(1-cosine(chromaAt(f,t-.92*p,t-.05),chromaAt(f,t+.05,t+.92*p)))
  // Dynamics on the pulse alone cannot distinguish a steady kick from a
  // longer bass-and-snare pattern. Integrate changes between the pulses too.
  function bandChange(lo:number,hi:number){
    const from=Math.max(0,Math.floor((t-.05)*SPECTRA_PER_SECOND))
    const to=Math.min(f.spectrum.length/BANDS.length,Math.ceil((t+.20*p)*SPECTRA_PER_SECOND))
    let positive=0,level=0
    for(let k=lo;k<hi;k++){
      let m=0
      for(let j=from;j<to;j++)m=Math.max(m,f.spectrum[j*BANDS.length+k])
      positive+=Math.max(0,m-(f.spectrum[(from-1)*BANDS.length+k]||0))
      level+=m
    }
    return (positive+.55*level)/(hi-lo)
  }
  return [
    Math.log(.034+volume),
    Math.log(.039+bass),
    rise*1.6,
    onset,
    chord,
    treble,
    average(f.flux,t-.062,t+.079),
    average(f.mids,t-.01,t+window),
    harmony,
    bandChange(0,4),bandChange(4,11),bandChange(11,BANDS.length),
    average(f.bass,t+.19*p,t+.9*p),average(f.onset,t+.19*p,t+.9*p),
    average(f.sparkle,t+.19*p,t+.9*p),average(f.roughness,t-.04,t+.35*p)
  ]
}

// Strong bass attacks and harmonic changes often carry bar accents. The high
// band helps identify recurring patterns without favouring every snare hit.
const WEIGHTS=[1.11,.65,.36,.48,.28,.25,.26,.34,.38,.42,.36,.25,.28,.16,.13,.06]
const ACCENT=[.92,.74,.44,.49,.48,.02,.28,.16,.47,.39,.19,.09,.16,.05,.04,.05]
const D=WEIGHTS.length
function detrend(features:number[][]) {
  const accents=new Float32Array(features.length)
  const vectors=features.map((row,i)=>{
    const start=Math.max(0,i-5),end=Math.min(features.length,i+6)
    return row.map((v,k)=>{
      let sum=0
      for(let j=start;j<end;j++)sum+=features[j][k]
      const x=Math.tanh((v-sum/(end-start))*(k<=1?1.8:k===8?1.55:3.1))
      accents[i]+=x*ACCENT[k]
      return x*WEIGHTS[k]
    })
  })
  return {accents,vectors}
}

type Profile=ReturnType<typeof detrend>
interface Cycle { units:number; offset:number; score:number; confidence:number; levels:number[] }

/** Cross-cycle variance explained by a repeating accent pattern, corrected for
 * the number of phase bins. This lets a short fundamental beat its multiples. */
function fold(a:Profile,start:number,end:number,units:number) {
  const sum=Array.from({length:units},()=>new Float64Array(D))
  const levels=new Array<number>(units).fill(0)
  const count=new Uint16Array(units)
  let total=0,repeat=0,ref=0,accentPower=0,levelPower=0
  for(let i=start;i<end;i++){
    const bin=i%units,v=a.vectors[i]
    levels[bin]+=a.accents[i]
    accentPower+=a.accents[i]**2
    levelPower+=v[0]*v[0]
    count[bin]++
    for(let j=0;j<D;j++){
      sum[bin][j]+=v[j]
      total+=v[j]*v[j]
      if(i-start>=units){
        const prev=a.vectors[i-units][j]
        repeat+=prev*v[j]
        ref+=(prev*prev+v[j]*v[j])*.5
      }
    }
  }
  const samples=end-start
  let explained=0,accent=0,volume=0
  for(let k=0;k<units;k++){
    const n=Math.max(1,count[k])
    levels[k]/=n
    accent+=levels[k]**2*n
    volume+=sum[k][0]**2/n
    for(let j=0;j<D;j++)explained+=sum[k][j]**2/n
  }
  const bias=units/samples
  const reduced=(captured:number,power:number)=>clamp((captured/(power+.001)-bias)/(1-bias),-1,1)
  const shape=.52*reduced(explained,total)+.23*reduced(accent,accentPower)+.25*repeat/(ref+.001)
  const dynamics=reduced(volume,levelPower)
  const ratio=shape+.46*Math.max(0,dynamics-shape-.09)*clamp(levelPower/(samples*.006))
  const reliability=clamp(total/(samples*.019))*clamp((samples/units-1.6)*.6)
  return {ratio:ratio*reliability,levels}
}

const STRIDE=3
// Do timbral transitions fall on the same phase? An arrangement can mark
// bars in a steady unaccented kick pattern. Only give these votes much weight
// when the pulse is stable and several independent landmarks agree.
function anchors(p:Pulse,c:Context){
  const points:{beat:number;weight:number}[]=[]
  const n=c.novelty.length
  const limit=percentile(c.novelty,.58)
  const typical=percentile(c.novelty,.90)
  for(let i=8;i<n-8;i++){
    const v=c.novelty[i]
    if(v<Math.max(limit,.13))continue
    let best=true,low=0
    for(let j=i-8;j<=i+8;j++){
      if(c.novelty[j]>v){best=false;break}
      if(Math.abs(j-i)>4)low+=c.novelty[j]/8
    }
    if(!best||v<low*1.12)continue
    const t=i*STRIP
    const j=indexAt(p.beats,t)
    const phase=(t-p.beats[j])/(p.beats[j+1]-p.beats[j])
    const weight=clamp((v-.67*low)/Math.max(.22,typical),0,1.4)
    points.push({beat:j+phase,weight})
  }
  const total=points.reduce((s,x)=>s+x.weight,0)
  const stable=clamp((p.pulseConfidence-.15)*2.1)*clamp((total-1.6)/3.2)*clamp((mean(c.drive)-.146)*5.3)
  const vote=new Map<number,number>()
  for(let units=4;units<=24;units++){
    if(units%2&&units>15)continue
    const n=units/2,step=units%2?1:2
    const length=n*60/p.bpm
    const prior=Math.exp(-1.37*Math.log(length/2.0)**2)
    for(let offset=0;offset<units;offset+=step){
      let matches=0
      for(const point of points){
        const index=(point.beat-offset/2)/n
        const error=Math.abs(index-Math.round(index))*n
        matches+=point.weight*Math.exp(-2.2*error*error)
      }
      const fit=matches/Math.max(.1,total)
      const chance=Math.min(.87,1.17/n)
      vote.set(units*32+offset,stable*prior*clamp((fit-chance-.05)/(1-chance)))
    }
  }
  return vote
}

/** Louder attacks need not mark beat one. In bowed, sustained or picked
 * parts look for harmonic restarts and repeated low-register entries. Use
 * only the portion of a note in which there is a voiced pitch to measure. */
function tonalEntries(f:Features,p:Pulse){
  const n=p.tempo.length
  const profiles:Float32Array[]=[]
  const pitch=new Float32Array(n),reliability=new Float32Array(n)
  for(let i=0;i<n;i++){
    const t=p.beats[i],period=p.beats[i+1]-t
    const a=t+period*.16,b=t+period*.84
    profiles.push(chromaAt(f,a,b))
    let hz=0,sum=0
    const lo=Math.floor(a*HZ),hi=Math.min(f.voicing.length,Math.ceil(b*HZ))
    for(let j=lo;j<hi;j++){
      const weight=f.voicing[j]**2
      hz+=f.register[j]*weight
      sum+=weight
    }
    pitch[i]=hz/(sum+.0001)
    reliability[i]=clamp(sum/(.69*(hi-lo)+.0001))
  }
  const transitions=new Float32Array(n)
  for(let i=1;i<n;i++){
    const confidence=reliability[i]*reliability[i-1]
    const change=1-cosine(profiles[i],profiles[i-1])
    const neighbours=[i-2,i-1,i+1,i+2].filter(j=>j>=0&&j<n&&reliability[j]>.33)
    const drop=neighbours.length?mean(neighbours.map(j=>pitch[j]))-pitch[i]:0
    transitions[i]=confidence*(change+.32*Math.tanh(drop/5.6))
  }
  const byPhase=new Map<number,number>()
  for(let count=2;count<=12;count++){
    if(n/count<5)continue
    const means=new Float32Array(count),denom=new Float32Array(count)
    for(let i=1;i<n;i++){
      means[i%count]+=transitions[i]
      denom[i%count]++
    }
    for(let i=0;i<count;i++)means[i]/=denom[i]
    const center=mean(means)
    // Correct for the many possible phase bins of a long cycle.
    const sigma=.104*Math.sqrt(count/n)
    const seconds=count*60/p.bpm
    const prior=Math.exp(-1.96*Math.log(seconds/2.09)**2)
    for(let i=0;i<count;i++){
      const support=clamp((means[i]-center-sigma)*2.12,0,.47)*prior
      byPhase.set(count*64+i*2,support)
    }
  }
  return byPhase
}

/** Distinguish a repeating multi-bar riff from a change of meter. A nested
 * cycle is eligible only when it has strong *independent* evidence in other
 * windows, has a useful duration, and shares the same pickup phase. */
function hierarchy(windows:Cycle[][],p:Pulse){
  const scores=new Map<number,number[]>()
  for(const window of windows)for(const c of window){
    if(c.units===0)continue
    const key=c.units*32+c.offset
    if(!scores.has(key))scores.set(key,[])
    scores.get(key)!.push(c.score)
  }
  const evidence=new Map<number,number>()
  for(const [key,a] of scores){
    const support=clamp((percentile(a,.84)-.21)*4.73)
    evidence.set(key,support*clamp((mean(a)-.014)*8.25))
  }
  const independent=new Map<number,number>()
  for(const [i,window] of windows.entries()){
    const bpm=p.tempo[i*STRIDE].bpm
    const index=new Map(window.map(c=>[c.units*32+c.offset,c]))
    const boost=new Map<Cycle,number>()
    for(const wide of window){
      const seconds=wide.units*30/bpm
      if(seconds<2.52||wide.score<.095)continue
      for(const div of [2,3]){
        if(wide.units%div!==0)continue
        const short=wide.units/div,span=seconds/div
        if(span<1.17||span>2.91)continue
        const key=short*32+(wide.offset%short)
        const child=index.get(key)
        if(!child)continue
        // A genuine long bar may also contain strong secondary accents.
        // If the longer period wins throughout, keep that interpretation.
        const parentScores=scores.get(wide.units*32+wide.offset)!
        const childScores=scores.get(key)!
        if(!independent.has((wide.units*32+wide.offset)*1024+key)){
          let wins=0
          for(let k=0;k<childScores.length;k++){
            if(childScores[k]>.15&&childScores[k]>parentScores[k]+.035)wins++
          }
          independent.set((wide.units*32+wide.offset)*1024+key,clamp(wins/(.115*childScores.length)))
        }
        const w=(evidence.get(key)||0)*independent.get((wide.units*32+wide.offset)*1024+key)!*
          clamp((seconds-2.52)/.33)*clamp((span-1.17)/.23)
        if(w<=0)continue
        const support=w*Math.max(0,wide.score-child.score)
        boost.set(child,Math.max(boost.get(child)||0,support*.94))
        wide.score-=support*.37
        child.confidence=Math.max(child.confidence,wide.confidence*w*.73)
      }
    }
    for(const [child,value] of boost)child.score+=value
  }
}

function hypotheses(profile:Profile,fine:Profile,center:number,bpm:number,votes:Map<number,number>,tonal:Map<number,number>){
  const rows:Cycle[]=[]
  const ratios=new Float32Array(25)
  const start=Math.max(0,Math.min(center-21,profile.vectors.length-43)),end=Math.min(profile.vectors.length,start+43)
  // Half-pulse hypotheses can explain an alternating long/short grouping
  // (for example 2+2+3) whose downbeat switches sides of the pulse grid.
  for(let units=4;units<=24;units++){
    if(units%2 && units>15)continue
    const divide=units%2===0?2:1,period=units/divide
    if((end-start)*2<units*2.35)continue
    const folded=fold(divide===2?profile:fine,start*2/divide,end*2/divide,period)
    const {ratio,levels}=folded
    const max=Math.max(...levels),min=Math.min(...levels)
    ratios[units]=ratio
    let smaller=0
    for(let sub=4;sub<units;sub++){
      if(units%sub===0)smaller=Math.max(smaller,ratios[sub])
    }
    const length=units*30/bpm
    // A longer harmonic loop need not be a longer bar. Prefer a shorter
    // cycle if it already explains most of the recurrence.
    const repeated=smaller>ratio*.63?Math.min(.21,smaller*.46)*clamp((length-1.94)/.98):0
    const evidence=ratio-.006*(period-2)-(divide===1?.052:0)-repeated
      -.066*Math.abs(Math.log(length/2.1))-.118*Math.log(length/2.1)**2
    const confidence=clamp((ratio-.012)*2.17)
    for(let phase=0;phase<period;phase++){
      const anchor=(levels[phase]-max)/(.25+max-min)
      const structural=(votes.get(units*32+phase*divide)||0)*clamp(1.25-1.52*ratio)
      const harmony=(tonal.get(units*32+phase*divide)||0)*clamp(1.37-1.66*ratio)
      rows.push({units,offset:phase*divide,score:evidence+anchor*.21+.69*structural+harmony,
        confidence:clamp(confidence+.98*structural+1.57*harmony),levels})
    }
  }
  rows.push({units:0,offset:0,score:.044,confidence:0,levels:[]})
  return rows
}

/** Jointly select cycle length and pickup offset over time. Changes to
 * either are possible, but a single fill cannot flip the next bar. */
function solve(windows:Cycle[][]) {
  let prev=new Float64Array(0)
  const links:Uint16Array[]=[]
  for(let i=0;i<windows.length;i++){
    const row=windows[i]
    const path=new Uint16Array(row.length)
    const score=new Float64Array(row.length)
    const earlier=windows[i-1]
    for(let k=0;k<row.length;k++){
      const choice=row[k]
      let top=i===0?0:-Infinity
      for(let j=0;j<prev.length;j++){
        const a=earlier[j]
        const cost=choice.units===a.units?(choice.offset===a.offset?0:1.75):
          choice.units&&a.units?(choice.units%a.units===0||a.units%choice.units===0?2.45:1.55):.89
        if(prev[j]-cost>top){top=prev[j]-cost;path[k]=j}
      }
      score[k]=top+choice.score
    }
    prev=score
    links.push(path)
  }
  const result=new Array<Cycle>(windows.length)
  let idx=prev.indexOf(Math.max(...prev))
  for(let i=windows.length-1;i>=0;i--){
    result[i]=windows[i][idx]
    idx=links[i][idx]
  }
  return result
}

function grouping(row:Cycle){
  const {levels}=row,n=levels.length
  if(n<=3)return [n]
  // Search all asymmetric binary and ternary partitions for secondary accents.
  const shift=row.units===n?row.offset:row.offset/2
  const best=new Array<number>(n+1).fill(-Infinity)
  const prev=new Uint8Array(n+1)
  best[0]=0
  for(let i=2;i<=n;i++)for(const g of [2,3]){
    if(i<g)continue
    const a=best[i-g]+(i===n?0:levels[(shift+i)%n]-.025)+(n%3===0&&g===3?.055:0)
    if(a>best[i]){best[i]=a;prev[i]=g}
  }
  const sizes:number[]=[]
  for(let k=n;k>0;k-=prev[k])sizes.unshift(prev[k])
  return sizes
}
function beatTime(beats:Float32Array,unit:number) {
  const b=Math.floor(unit/2)
  return unit%2?lerp(beats[b],beats[b+1],.5):beats[b]
}

/** Local meter and pickup evidence on the chosen grid. A strong neural
 * bar must explain recurrent accents, not just one large transient. The
 * duration of each hypothesis is still allowed to change in the Viterbi
 * pass. Complementary-band attacks help to disambiguate syncopated bass. */
function reinforce(windows:Cycle[][],p:Pulse,whole:number[][],f:Features,e?:Evidence){
  const n=whole.length
  const posterior=e?p.beats.slice(0,n).map(t=>localProbability(e.bar,t)):null
  // A held or anticipated bass note can be the loudest event of a bar.
  // Compare synchronous *entries* of independently normalised bands. A
  // broad attack gets more support than one loud isolated instrument.
  const attacks=whole.map((x,i)=>{
    const t=p.beats[i], frame=Math.round(t*SPECTRA_PER_SECOND)
    const rise=(v:Float32Array)=>average(v,t+.02,t+.12)-average(v,t-.12,t-.02)
    let change=0
    for(let j=0;j<BANDS.length;j++){
      let delta=0
      for(let q=0;q<3;q++){
        delta+=(f.spectrum[(frame+q)*BANDS.length+j]||0)-
          (f.spectrum[(frame-3+q)*BANDS.length+j]||0)
      }
      change+=Math.max(0,delta)/BANDS.length
    }
    return .34*x[3]+.69*peak(f.flux,t,.03,.045)+.74*change+
      .49*rise(f.loudness)+.45*rise(f.mids)+.34*rise(f.sparkle)+.27*rise(f.bass)
  })
  const global=posterior?barPosterior(posterior):[]
  const consensus=global[0]?.score>.68&&global[0].score-global[1].score>.18?global[0]:null
  for(let i=0;i<windows.length;i++){
    const start=Math.max(0,Math.min(i*STRIDE-21,n-43))
    const end=Math.min(n,start+43)
    const proposals=posterior?barPosterior(posterior,start,end):[]
    const leading=proposals[0]
    const reliability=leading?clamp((leading.score-.42)*2.59)*
      clamp((leading.score-(proposals[1]?.score||0))*6.4):0
    const index=new Map(proposals.map(v=>[32*v.pulses+v.phase,v]))
    const cache=new Map<number,number[]>()
    for(const row of windows[i]){
      if(!row.units||row.units%2)continue
      const length=row.units/2,phase=row.offset/2
      if(!cache.has(length)){
        const bins=new Array<number>(length).fill(0),counts=bins.slice()
        for(let j=start;j<end;j++){bins[j%length]+=attacks[j];counts[j%length]++}
        for(let j=0;j<length;j++)bins[j]/=Math.max(1,counts[j])
        cache.set(length,bins)
      }
      if(consensus&&length===consensus.pulses&&phase===consensus.phase){
        const prior=.27*consensus.score*(1-reliability*.6)
        row.score+=prior
        row.confidence=Math.max(row.confidence,consensus.score*.65)
      }
      const net=index.get(length*32+phase)
      if(!net||!leading||!reliability)continue
      const evidence=net.score*reliability*(net.score/leading.score)**2
      row.score+=.86*evidence
      row.confidence=Math.max(row.confidence,evidence)
    }
    // Evidence about pickup phase must not change the length of a
    // cycle. Preserve the winning score and confidence within each set of
    // phases. Otherwise a single displaced attack can double the meter.
    for(const [length,bins] of cache){
      const team=windows[i].filter(x=>x.units===2*length)
      const spread=Math.max(...bins)-Math.min(...bins)
      const prior=Math.max(...team.map(x=>x.score))
      const weight=.69*clamp((spread-.10)*2.1)*clamp((end-start)/length/6.5)
      const anchor=Math.max(...bins)
      for(const row of team)row.score-=weight*clamp(anchor-bins[row.offset/2],0,.74)
      const loss=prior-Math.max(...team.map(x=>x.score))
      for(const row of team)row.score+=loss
    }
  }
}

/** A locally corrected pulse can still carry the same written rhythm.
 * Require agreement in actual seconds across a run of whole bars, including
 * both boundaries. Only keep a finer reading if its accent evidence is
 * stronger. Pulse counts, pickup indices and times stay on the new clock. */
function reconcile(bars:Bar[],beats:Float32Array,reference:Measures,evidence?:Evidence){
  // If grouping on the new clock abstains, a bar can still be heard in
  // the subdivisions. Require both endpoints on the chosen pulse and
  // support from an independent bar channel before keeping such a run.
  if(!bars.length&&evidence){
    const matches:Bar[]=[]
    for(const old of reference.bars){
      const pulses=old.meter.pulses/2
      if(pulses<1||!Number.isInteger(pulses))continue
      const beat=indexAt(beats,old.start+.085)
      const start=beats[beat],end=beats[beat+pulses]
      if(end===undefined||Math.abs(start-old.start)>.085||Math.abs(end-old.end)>.085||
        matches.length&&start<matches.at(-1)!.end)continue
      matches.push({start,end,beat,meter:{...old.meter,pulses}})
    }
    if(matches.length>=5&&matches.length>=.68*reference.bars.length&&
      mean(matches.map(m=>m.meter.confidence))>=.5&&
      mean(matches.map(m=>localProbability(evidence.bar,m.start)))>=.5){
      for(const row of matches)if(row.meter.confidence>=.35)bars.push(row)
    }
    return
  }
  const starts=Float32Array.from(bars,b=>b.start)
  if(starts.length<5)return
  const aligned=(t:number)=>{
    const i=indexAt(starts,t)
    return i+1<starts.length&&Math.abs(t-starts[i])>Math.abs(t-starts[i+1])?i+1:i
  }
  const adjacent=(t:number,u:number)=>Math.abs(t-u)<.085
  const additions:Bar[]=[]
  for(let i=0;i<reference.bars.length;){
    const first=i,prior=reference.bars[i].meter
    while(++i<reference.bars.length){
      const b=reference.bars[i]
      if(b.meter.pulses!==prior.pulses||b.meter.numerator!==prior.numerator||
         b.meter.denominator!==prior.denominator||!adjacent(reference.bars[i-1].end,b.start))break
    }
    const run=reference.bars.slice(first,i)
    const pairs=run.map(old=>({old,now:bars[aligned(old.start)]})).filter(({old,now})=>
      now.meter.pulses*2===old.meter.pulses&&adjacent(old.start,now.start)&&adjacent(old.end,now.end))
    if(pairs.length<5||pairs.length<.68*run.length)continue
    const support=mean(pairs.map(x=>x.old.meter.confidence))
    if(support<.50||support<mean(pairs.map(x=>x.now.meter.confidence)))continue
    const notation=(m:Meter)=>({...m,numerator:prior.numerator,denominator:prior.denominator,groups:prior.groups})
    for(const {now} of pairs)now.meter=notation(now.meter)
    // Keep corroborated leading or trailing bar lines in a gap when they
    // land exactly on the new pulse. Never overwrite a competing bar.
    for(const b of run){
      if(b.meter.confidence<.35)continue
      const j=indexAt(beats,b.start+.085)
      const pulses=prior.pulses/2,end=beats[j+pulses]
      if(!Number.isInteger(pulses)||!adjacent(beats[j],b.start)||!adjacent(end,b.end))continue
      const idx=indexAt(starts,beats[j]+.085)
      if(bars[idx].start<end-.085&&bars[idx].end>beats[j]+.085||starts[idx+1]<end-.085)continue
      additions.push({start:beats[j],end,beat:j,meter:{...b.meter,pulses}})
    }
  }
  if(additions.length){
    bars.push(...additions)
    bars.sort((a,b)=>a.start-b.start)
  }
}

export function* measureSteps(f:Features,p:Pulse,c:Context=context(f),evidence?:Evidence,fineClock?:Pulse):import('./pass.ts').Pass<Measures> {
  const {beats,tempo}=p
  const whole:number[][]=[],halves:number[][]=[]
  for(let i=0;i<tempo.length;i++){
    if((i&127)===0)yield .1*i/tempo.length
    const t=beats[i],d=beats[i+1]-t
    whole.push(moment(f,t,d))
    halves.push(moment(f,t+d*.5,d))
  }
  const full=detrend(whole),weak=detrend(halves)
  const fine:Profile={vectors:[],accents:new Float32Array(whole.length*2)}
  const accent=new Float32Array(beats.length)
  for(let i=0;i<whole.length;i++){
    fine.vectors.push(full.vectors[i],weak.vectors[i])
    fine.accents[2*i]=full.accents[i]
    fine.accents[2*i+1]=weak.accents[i]
    accent[i]=clamp(.43+.22*full.accents[i])
  }
  const bars:Bar[]=[]
  if(whole.length<5||p.pulseConfidence===0)return {accent,bars,downbeats:new Float32Array(0),meter:null}
  const votes=anchors(p,c),tonal=tonalEntries(f,p)
  const windows:Cycle[][]=[]
  const limit=fineClock?.51:1
  for(let i=0;i<whole.length;i+=STRIDE){
    if(i%(4*STRIDE)===0)yield .1+.64*limit*i/whole.length
    windows.push(hypotheses(full,fine,i,p.tempo[i].bpm,votes,tonal))
  }
  yield .1+.64*limit
  hierarchy(windows,p)
  reinforce(windows,p,whole,f,evidence)
  yield .1+.77*limit
  const path=solve(windows)
  for(let u=0;u<whole.length*2;u++){
    const at=(u:number)=>path[Math.min(path.length-1,Math.round(u/(STRIDE*2)))]
    let row=at(u)
    // Align a meter change to the common boundary, even when the centre
    // of the inference window crosses that boundary a few pulses late.
    const next=at(u+Math.max(3,row.units*.57))
    if(next.units&&next.units!==row.units&&(u-next.offset)%next.units===0)row=next
    if(!row.units||(u-row.offset)%row.units!==0)continue
    const start=beatTime(beats,u),end=beatTime(beats,u+row.units)
    if(start>=f.duration-.064)break
    const prev=bars[bars.length-1]
    if(prev&&start<prev.start+.62*(prev.end-prev.start))continue
    const groups=grouping(row)
    const n=row.levels.length
    const i=Math.floor(u/2)
    const pulse=mean(tempo.slice(Math.max(0,i-5),i+6).map(t=>t.confidence))
    const confidence=row.confidence*clamp(.46+1.23*pulse)
    if(confidence<.075)continue
    if(prev&&prev.end>start)prev.end=start
    let numerator=n,denominator:4|8=row.units===n||n>4&&(tempo[i].bpm>157||n%3===0)?8:4
    // Distinguish compound pulses from simple pulses by measuring internal
    // thirds against the middle and against neighbouring non-beat positions.
    if(n<=4){
      let ternary=0,binary=0,floor=0,count=0,weak=0,strong=0
      for(let j=Math.max(0,i-10);j<Math.min(whole.length,i+11);j++){
        const t=beats[j],d=beats[j+1]-t
        const part=(x:number)=>peak(f.onset,t+d*x,.026,.031)
        const early=part(1/3),late=part(2/3)
        ternary+=Math.min(early,late)
        weak+=early
        strong+=late
        binary+=part(.5)
        floor+=(part(.17)+part(.83))*.5
        count++
      }
      const compound=ternary>.18*count&&ternary>1.55*Math.max(binary,floor)
      // A compound duple accompaniment often omits the middle note of
      // the triplet. Require a clear long-short response and little evidence
      // at the binary split, to avoid reading every shuffle as compound.
      const lilt=n===2&&strong>.26*count&&strong>2.32*Math.max(binary,floor)&&weak>.77*floor&&
        strong+weak>3.4*Math.max(binary,floor)&&tempo[i].bpm<146
      if(compound||lilt){
        numerator=n*3;denominator=8
        groups.splice(0,groups.length,...Array(n).fill(3))
      }
    }
    const meter:Meter={numerator,denominator,groups,pulses:row.units/2,confidence}
    bars.push({start,end:Math.min(end,f.duration),beat:u/2,meter})
  }
  if(fineClock)reconcile(bars,beats,yield* stage(measureSteps(f,fineClock,c,evidence),.55,.97),evidence)
  const tally=new Map<string,Meter[]>()
  for(const {meter} of bars){
    const {numerator,denominator}=meter
    const key=numerator+'/'+denominator+'@'+meter.pulses
    if(!tally.has(key))tally.set(key,[])
    tally.get(key)!.push(meter)
  }
  const weight=(a:Meter[])=>a.reduce((s,m)=>s+m.confidence*m.pulses,0)
  const main=[...tally.values()].sort((a,b)=>weight(b)-weight(a))[0]
  const meter=main?.length?{...main[Math.floor(main.length/2)],confidence:mean(main.map(m=>m.confidence))}:null
  return {accent,bars,downbeats:Float32Array.from(bars,r=>r.start),meter}
}

export function measures(...params:Parameters<typeof measureSteps>){return run(measureSteps(...params))}
