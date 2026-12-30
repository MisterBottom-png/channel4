/** Assigning a phrase to an audible part is harder than detecting the
 * part. A supporting bass or drum need not own the melody. Use a short
 * overlap window for handoffs and a second pass for phrase-level evidence.
 * This module has no access to the tempo grid, profile, seed or file name. */
import { clamp, smooth } from '../math.ts'
import { blur, sample } from './curves.ts'
import { PACE, instruments, type Parts, type Instrument } from './parts.ts'

export const leaders=[...instruments,'lead','unknown'] as const
export type Leader=typeof leaders[number]
const RATE=5, RATIO=PACE/RATE, BROAD=9, NONE=10
type Carried=Exclude<Instrument,'vocals'>|'lead'
export interface Owner {
  start:number
  end:number
  leader:Leader
  balance:number
  support:number
  alternative:Leader
  solo:boolean
}
export interface Handover {
  from:Carried
  to:Carried
  time:number
  strength:number
  supported:boolean
}
export interface Performance {
  hz:5
  order:Uint8Array
  support:Float32Array
  phrases:Owner[]
  handovers:Handover[]
  // Low pressure, sustained movement, staccato attacks, solo prominence
  // and transfer of focus. Smooth audio-time fields for moving surfaces.
  low:Float32Array
  flight:Float32Array
  accents:Float32Array
  solo:Float32Array
  change:Float32Array
}

type Gesture={
  leadActivity:{sustain:Float32Array}
  bassActivity:{sustain:Float32Array}
  tonal:Float32Array
  lead:{direction:Float32Array}
}
type Window={start:number;end:number}
function rank(e:Float32Array){
  let best=-1,second=-1,first=0,next=0
  for(let k=0;k<e.length;k++){
    const v=e[k]
    if(v>first){second=best;next=first;best=k;first=v}
    else if(v>next){second=k;next=v}
  }
  const margin=first-next
  // No tie-break by pitch, volume or fixed family order.
  const strength=smooth(.15,.55,first)*smooth(.016,.21,margin)
  return {best:strength>=.18?best:NONE,
    other:second>=0&&next>=.13?second:NONE,strength,margin}
}
export function* conduct(parts:Parts,l:Gesture,phrases:Window[],energy:Float32Array,duration:number){
  const n=Math.max(1,Math.ceil(duration*RATE))
  const length=l.tonal.length
  const support=new Float32Array(n),flight=support.slice(),low=support.slice(),accents=support.slice()
  const solo=support.slice(),change=support.slice()
  const order=new Uint8Array(n).fill(NONE)
  const votes=new Float32Array(n*NONE)
  const tmp=new Float32Array(NONE)
  const {lanes,affinity}=parts
  for(let i=0;i<n;i++){
    if((i&127)===0)yield .81*i/n
    const a=Math.max(0,i*RATIO-19),b=Math.min(length,i*RATIO+20)
    const num=Math.max(1,b-a)
    const active=smooth(.025,.31,sample(energy,i/RATE))
    if(!active)continue
    let body=0,melody=0,motion=0,reliable=0
    for(let j=a;j<b;j++){
      melody+=l.leadActivity.sustain[j];body+=l.bassActivity.sustain[j]
      motion+=Math.abs(l.lead.direction[j])
      reliable+=l.tonal[j]
    }
    const contour=smooth(.026,.45,motion/num)
    const tonal=clamp(reliable/num)
    const line=clamp(melody/num*(1.15+.42*contour))
    const bass=clamp(body/num*1.35)
    let held=0,lowPressure=0,point=0,drums=0,named=0
    tmp.fill(0)
    for(let k=0;k<lanes.length;k++){
      // Experimental singing and speech must not influence the geometry.
      if(k===5)continue
      const lane=lanes[k]
      let presence=0,emphasis=0,score=0,playing=0,impulse=0,sustained=0,high=0
      for(let j=a;j<b;j++){
        presence+=lane.confidence[j]
        emphasis+=lane.prominence[j]
        impulse+=lane.onset[j]
        sustained+=lane.sustain[j]
        high+=+(lane.confidence[j]>=lane.threshold)
        if(k<5)playing+=affinity[j*6+k]
      }
      const p=presence/(num*255),art=emphasis/(num*255)
      const attack=impulse/255,span=sustained/(num*255)
      if(k>=6){
        const hit=clamp((attack+.36*emphasis/255)*.45)
        const pulse=hit*(k===6?1:k===7?.91:.58)
        drums+=pulse
        if(high>=1)score=.60*pulse
      }else{
        const likely=smooth(.26,.65,p)*tonal
        const part=playing/(num*255)
        const floor=k===0?bass:line
        const detail=(.68*art+.17*span+.15*part)*(.46+.54*floor)
        const note=likely*span
        if(k===0)lowPressure=clamp((.88*note+.40*art)*bass)
        else{
          held=Math.max(held,note*line)
          if(k===1||k===2)point+=likely*clamp(attack*.57)*smooth(.08,.38,art)
        }
        // Keep soft estimates in expressive motion, demand higher
        // precision to name the part that carries the passage.
        if(high>=Math.min(5,num)&&p>=.31){
          score=detail*(.70+.30*smooth(.12,.57,high/num))
          if(k)named=Math.max(named,score)
        }
      }
      tmp[k]=clamp(score*active)
    }
    // A real sustained line can be heard without guessing the instrument.
    tmp[BROAD]=clamp(.65*active*line*tonal*(1-smooth(.16,.38,named)))
    if(tmp[0]===0)tmp[0]=clamp(.37*active*bass*tonal*(1-.38*line))
    votes.set(tmp,i*NONE)
    const {best,strength,margin}=rank(tmp)
    order[i]=best;support[i]=strength
    const isolated=best>0&&(best<5||best===BROAD)
    solo[i]=isolated?strength*smooth(.17,.48,margin)*line:0
    flight[i]=clamp(active*line*tonal*(.45+.32*contour+.64*held+.26*solo[i]))
    low[i]=clamp(active*(.51*bass+.73*lowPressure))
    accents[i]=clamp(active*(.60*drums+.43*point))
  }
  // A handover needs at least 600 ms of continuous evidence on each
  // side. Ties and ambiguous gaps remain visible as unassigned spans.
  const handovers:Handover[]=[]
  let last=NONE,until=-1,previous=0
  for(let i=0;i<n;){
    const who=order[i]
    let j=i,sum=0
    while(j<n&&order[j]===who)sum+=support[j++]
    if(who!==NONE&&j-i>=3){
      const known=sum/(j-i)
      if(last!==NONE&&who!==last&&i-until<=6){
        const edge=Math.round((i+until)*.5)
        const strength=Math.sqrt(known*previous)
        // Identify a source entrance without shifting the audible attack.
        let t=edge/RATE,merit=0
        if(who<BROAD){
          const x=lanes[who]
          const center=edge*RATIO
          for(let k=Math.max(0,center-16);k<Math.min(length,center+17);k++){
            const v=x.onset[k]*(1-.6*Math.abs(k-center)/17)
            if(v>merit){merit=v;t=k/PACE}
          }
        }
        handovers.push({from:leaders[last] as Carried,to:leaders[who] as Carried,
          time:t,strength,supported:merit>=64})
        const at=Math.round(t*RATE)
        for(let l=Math.max(0,at-4);l<Math.min(n,at+6);l++)
          change[l]=Math.max(change[l],strength*(1-smooth(0,6,Math.abs(l-at))))
      }
      last=who;previous=known;until=j
    }
    i=j
  }
  yield .92
  const owners:Owner[]=[]
  for(const {start,end} of phrases){
    const a=clamp(Math.round(start*RATE),0,n-1),b=clamp(Math.round(end*RATE),a+1,n)
    tmp.fill(0)
    let weight=0,isolated=0
    for(let i=a;i<b;i++){
      const w=.43+.19*sample(energy,i/RATE)+.38*support[i]
      for(let k=0;k<NONE;k++)tmp[k]+=votes[i*NONE+k]*w
      isolated+=solo[i]
      weight+=w
    }
    for(let k=0;k<NONE;k++)tmp[k]/=weight
    const {best,other,margin,strength}=rank(tmp)
    owners.push({start,end,leader:leaders[best],alternative:leaders[other],support:strength,
      balance:margin,solo:best>0&&(best<5||best===BROAD)&&isolated/(b-a)>.29})
  }
  return {hz:RATE as 5,order,support,handovers,phrases:owners,flight:blur(flight,1),low:blur(low,1),
    change:blur(change,1),accents:blur(accents,1),solo:blur(solo,2)} satisfies Performance
}
