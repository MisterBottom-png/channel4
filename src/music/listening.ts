import type { Evidence } from './beat-model.ts'
import type { Measures } from './measure.ts'
import type { Features } from './features.ts'
import type { Pulse } from './pulse.ts'
import type { Rest } from './entrances.ts'
import type { Timing, TimingMode } from './timing.ts'
import { clamp, lerp } from '../math.ts'
import { HZ, indexAt, mean, percentile, peak } from './curves.ts'
import { localProbability } from './tracker.ts'

/** In-memory timeline v1. All times are seconds from retained PCM sample
 * zero. Intervals are half open. Scores express support, never probability.
 * Legacy Chart buffers are referenced, not duplicated. */
export type Lane={values:Float32Array;hz:number;origin:number;unit:string;validity:'all'|'positive'|Float32Array}
export const lane=(values:Float32Array,hz:number,unit:string,validity:Lane['validity']='all'):Lane=>
  ({values,hz,origin:0,unit,validity})
export type RateChoice={
  ratio:number;offset:number;bpm:number;support:number;attack:number;network:number|null
  pulsesPerBar:number|null;barSeconds:number|null;sharedBars:boolean
}
export type ListeningSpan={
  start:number;end:number;mode:TimingMode;existence:number;timing:number;level:number
  barPhase:number;grouping:number;groups:number[];options:RateChoice[];path:number
}
export interface Listening {
  version:1
  rests:Rest[]
  observations:{attack:Lane;change:Lane;loudness:Lane}
  pulse:{
    raw:Float32Array;asserted:Float32Array
    /** Milliseconds from the selected beat to the local acoustic attack.
     * Missing offsets have validity=0. One entry per tempo point. */
    offset:Float32Array;valid:Uint8Array
    spans:ListeningSpan[]
  }
}

function signedAttack(f:Features,t:number){
  const at=Math.round(t*HZ)
  let best=-1
  for(let i=Math.max(0,at-8);i<=Math.min(f.onset.length-1,at+8);i++){
    if(f.onset[i]<.095||f.onset[i]<(f.onset[i+1]||0)||f.onset[i]<=(f.onset[i-1]||0))continue
    if(best<0||f.onset[i]-.022*Math.abs(i-at)>f.onset[best]-.022*Math.abs(best-at))best=i
  }
  return best<0?null:best*10-t*1000
}

const levels=[[1,0],[1,.5],[.5,0],[.5,1],[2,0],[1.5,0],[1.5,1/3],[2/3,0],[2/3,.5],[3,0]] as const
function hypotheses(f:Features,p:Pulse,m:Measures,e:Evidence|undefined,a:number,b:number,start:number,end:number){
  const period=percentile(p.tempo.slice(a,b).map(t=>60/t.bpm),.5)
  const bars=m.bars.slice(indexAt(m.downbeats,start),indexAt(m.downbeats,end)+1)
    .filter(x=>x.end>start&&x.start<end)
  const primary=bars[Math.floor(bars.length/2)]?.meter
  const seconds=primary?primary.pulses*period:null
  const at=(u:number)=>{
    const i=Math.floor(u)
    return lerp(p.beats[i],p.beats[i+1],u-i)
  }
  const options:RateChoice[]=[]
  for(const [ratio,offset] of levels){
    const bpm=60*ratio/period
    if((bpm<24||bpm>324)&&ratio!==1)continue
    let attack=0,net=0,flux=0,contrast=0,off=0,n=0
    // Work in fractional *local pulse* units so expressive tempo is not
    // straightened to the median. Preserve both sides of the half clock.
    const spacing=period/ratio,w=clamp(.17*spacing,.024,.062)
    for(let k=0;k<Math.ceil((b-a)*ratio);k++){
      const u=a+offset+k/ratio
      if(u>=b)break
      const t=at(u),mid=at(u+.5/ratio)
      if(t<start||t>=end)continue
      const sound=peak(f.onset,t,w,w)
      attack+=sound
      contrast+=sound-peak(f.onset,mid,w,w)
      flux+=peak(f.flux,t,.048,.045)
      if(e){net+=localProbability(e.beat,t,2);off+=localProbability(e.beat,mid,2)}
      n++
    }
    if(!n)continue
    const network=e?net/n:null
    const cross=.58*attack/n+.26*flux/n+.16*clamp(contrast/n)
    const corroboration=e?(.72*net+.28*Math.max(0,net-off))/n:cross
    const count=primary?primary.pulses*ratio:null
    const sharedBars=!!count&&count>=2&&count<=15&&Math.abs(count*2-Math.round(count*2))<.001&&
      bars.every(x=>Math.abs((x.beat-a-offset)*ratio*2-Math.round((x.beat-a-offset)*ratio*2))<.15)
    const support=clamp(.59*cross+.33*corroboration+.08*Number(sharedBars))*clamp(n/4)
    options.push({ratio,offset,bpm,support,network,attack:attack/n,pulsesPerBar:sharedBars?count:null,barSeconds:seconds,sharedBars})
  }
  const selected=options.find(o=>o.ratio===1&&o.offset===0)
  options.sort((a,b)=>b.support-a.support||a.ratio-b.ratio||a.offset-b.offset)
  // Keep the most supported different rate and a competing phase. A
  // shifted phase does not imply a change of metrical level.
  const second=options.find(x=>x.ratio!==1),shift=options.find(x=>x.offset!==0)
  const kept=[...new Set([selected,second,shift,...options])].filter((x):x is RateChoice=>!!x).slice(0,5)
  const level=selected?clamp(.5+(selected.support-(second?.support??0))*1.6):0
  const barPhase=mean(bars.map(x=>x.meter.confidence))
  const grouping=primary?barPhase*mean(bars.map(x=>Number(x.meter.groups.join()===primary.groups.join())))*clamp(bars.length/3):0
  return {options:kept,level,barPhase,grouping,groups:primary?.groups??[]}
}

/** Retain competing explanations separately from the scoring clock.
 * A bounded Viterbi pass discourages choosing a new level every fill.
 * During a rest it forgets the old tempo and phase. */
function consistentPath(spans:ListeningSpan[]){
  let prev:number[]=[]
  const links:number[][]=[]
  for(const [i,s] of spans.entries()){
    const trace:number[]=[]
    const next=s.options.map((o,k)=>{
      let winner=-1,cost=prev.length?-Infinity:0
      for(const [j,v] of prev.entries()){
        const before=spans[i-1].options[j]
        const d=Math.abs(Math.log(o.bpm/before.bpm))
        const penalty=Math.min(.52,.62*d+d*d)+.09*Number(before.offset!==o.offset)
        if(v-penalty>cost){cost=v-penalty;winner=j}
      }
      trace[k]=winner
      return cost+o.support+(k===0?.075:0)
    })
    links.push(trace)
    prev=next
    if(!spans[i+1]?.options.length&&next.length){
      let j=next.indexOf(Math.max(...next))
      for(let z=i;z>=0&&j>=0;z--){
        spans[z].path=j
        j=links[z][j]
      }
    }
  }
}

export function listening(f:Features,raw:Pulse,p:Pulse,m:Measures,timing:Timing,rests:Rest[],e?:Evidence):Listening {
  const offset=new Float32Array(p.tempo.length),valid=new Uint8Array(offset.length)
  const heard:number[]=[],spans:ListeningSpan[]=[]
  for(const [i,t] of p.tempo.entries()){
    if(!t.confidence||t.time<0||t.time>=f.duration||timing.beatWeight[Math.round(t.time*HZ)]<=.14)continue
    heard.push(t.time)
    const d=signedAttack(f,t.time)
    if(d!==null){offset[i]=d;valid[i]=1}
  }
  for(const s of timing.timing){
    let start=s.start
    while(start<s.end){
      const ix=indexAt(p.beats,start)
      const a=ix+Number(p.beats[ix]<start-.00001)
      const limit=s.mode==='free'?p.tempo.length:Math.min(p.tempo.length,a+20)
      const end=Math.min(s.end,limit===p.tempo.length?s.end:p.beats[limit])
      const b=Math.min(limit,indexAt(p.beats,end-.0001)+1)
      const points=p.tempo.slice(a,b).filter(t=>t.time>=start&&t.time<end)
      const q=timing.beatWeight.subarray(Math.round(start*HZ),Math.round(end*HZ))
      const existence=mean(q)
      const reliability=mean(points.map(t=>t.confidence))
      const strength=existence*clamp(reliability*1.52)
      const info=s.mode==='free'||points.length<2?
        {options:[],level:0,barPhase:0,grouping:0,groups:[]}:
        hypotheses(f,p,m,e,a,b,start,end)
      spans.push({start,end,mode:s.mode,existence,timing:strength,...info,path:-1})
      if(end<=start)break
      start=end
    }
  }
  consistentPath(spans)
  return {version:1,rests,
    observations:{attack:lane(f.onset,100,'relative rise'),change:lane(f.flux,100,'relative flux'),loudness:lane(f.loudness,100,'relative RMS')},
    pulse:{raw:raw.beats.slice(0,raw.tempo.length),asserted:Float32Array.from(heard),offset,valid,spans}}
}

/** Respect shared views, including nested lanes and future typed arrays. */
export function transfers(result:unknown){
  const buffers=new Set<ArrayBuffer>()
  const seen=new Set<object>()
  function visit(v:unknown){
    if(!v||typeof v!=='object'||seen.has(v))return
    if(ArrayBuffer.isView(v)){
      if(v.buffer instanceof ArrayBuffer)buffers.add(v.buffer)
    }else{
      seen.add(v)
      if(v instanceof ArrayBuffer)buffers.add(v)
      else for(const item of Object.values(v))visit(item)
    }
  }
  visit(result)
  return [...buffers]
}
