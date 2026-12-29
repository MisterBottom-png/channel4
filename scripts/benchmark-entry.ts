/** Browser-only harness. Import the actual production decoder, inline worker,
 * preflight, course and simulator. No benchmark annotations enter this bundle. */
import { decodeFile } from '../src/sound.ts'
import { rhythm } from '../src/analysis.ts'
import { alignment } from '../src/audit.ts'
import { percentile } from '../src/music/curves.ts'
import { Ride, STEP } from '../src/physics.ts'
import { randomStream } from '../src/math.ts'

async function runFile(quick=false,exportChart=false){
  const file=document.querySelector('input')!.files![0]
  const origin=performance.now()
  const {chart}=await decodeFile(file,new AbortController().signal,undefined,quick?AbortSignal.abort():undefined)
  const ms=Math.round(performance.now()-origin)
  if(exportChart)Object.assign(window,{measuredChart:chart})
  const {duration,bpm,sections,beats,tempo,meter,phrases,plan}=chart
  const tempi=tempo.map(p=>p.bpm)
  if(!plan?.checked||!plan.audit||plan.checked.misses!==0)throw Error('Missing course verification')
  if(!(beats[beats.length-1]>duration&&beats.every((t,i)=>!i||t>beats[i-1])))throw Error('Invalid pulse sequence')
  const launches=sections.filter(s=>s.launch).map(s=>s.start)
  const crests=plan.peaks.filter(w=>w.start>=0&&w.start<duration).map(w=>w.start)
  for(const t of launches)if(!crests.some(x=>Math.abs(x-t)<.001))throw Error('Lift lost its crest')
  const dynamics=alignment(chart)
  const play:Record<string,string>={}
  const triggers:number[]=[]
  const passes:number[]=[]
  const presses:number[]=[]
  const releases:number[]=[]
  const airtimes:number[]=[]
  const policiesDetail:Record<string,unknown>={}
  const intervals=crests.slice(1).map((t,i)=>t-crests[i])
  let skipping=false,priorAir=0
  let drift=0,air=0
  const apex=(r:Ride,n=0)=>r.referenceDive?.(n)??(r.grounded?r.course.at(r.x).slope<0:r.vy<n)
  const rng=randomStream(72881)
  let press=false
  const policies:Record<string,(r:Ride)=>boolean>={
    apex:r=>apex(r),early:r=>apex(r,4),late:r=>apex(r,-5),
    boost:r=>apex(r),clock:r=>r.course.arcAt(r.course.timeline(r.time).x).dy<0,
    alternate:r=>{
      // Skip every other landing opportunity. No access to annotations.
      if(priorAir>0&&r.grounded)skipping=!skipping
      priorAir=r.air
      return !skipping&&apex(r)
    },
    relaxed:r=>r.grounded?r.course.at(r.x).slope<-.19:r.vy < -4,
    random:()=>{if(rng()<.042)press=!press;return press},
    held:()=>true,idle:()=>false
  }
  for(const [test,policy] of Object.entries(policies)){
    const r=new Ride(chart)
    const frames=Math.ceil(duration*60)
    const peaks=r.course.arcs.filter(a=>a.dy<0&&a.start>=0&&a.start<duration)
    const grades:Record<string,number>={}
    let target=0,lastPress=false,buttons=0,held=0,boostRequests=0,lift=false
    const crossings:number[]=test==='apex'?passes:[]
    const airborne:number[]=[]
    const landings:{time:number;phase:number;slope:number;lift:boolean;scored:boolean;miss:boolean}[]=[]
    if(peaks[0]?.start===0){crossings.push(0);target++}
    for(let i=0;i<frames;i++) {
      const t=i/60
      const beat=rhythm(chart,t)
      const ready=r.boostReady?.(t)??(beat.nearest>=r.nextBoostBeat)
      const untimed=beat.mode&&beat.mode!=='beat'
      if(test==='boost'&&ready&&(untimed||beat.distance<.009)||test==='random'&&rng()<.023){
        r.boost(t)
        boostRequests++
        if(r.boostVerdict)grades[r.boostVerdict]=(grades[r.boostVerdict]||0)+1
        if(untimed&&r.boostVerdict==='offbeat')throw Error('Free tap graded against the grid')
      }
      const old=r.x,oldTime=r.time,oldAir=r.air
      const delta=target<peaks.length?(r.course.arc?.(peaks[target].index)??peaks[target]).x-r.x:0
      r.advance((i+1)/60,policy(r))
      // Only a processed physics step can add a hold. The recording can
      // end partway through a frame, before the next 120 Hz update.
      if(r.diving)held+=r.time-oldTime
      if(r.diving!==lastPress){
        if(r.diving)buttons++
        if(test==='apex')(r.diving?presses:releases).push(oldTime)
        lastPress=r.diving
      }
      for(const e of r.events)if(e.type==='drop'){
        if(test==='apex')triggers.push(e.at)
        lift=true
      }
      if(r.grounded&&oldAir>.21){
        if(test==='apex')airtimes.push(oldAir)
        const a=r.course.at(r.x)
        const phase=a.arc.dy<0?a.progress:a.progress-1
        landings.push({time:r.time,phase,slope:a.slope,lift,
          scored:r.events.some(e=>e.type==='smooth'||e.type==='perfect'),miss:r.events.some(e=>e.type==='miss')})
        lift=false
      }
      {
        const after=target<peaks.length?r.x-(r.course.arc?.(peaks[target].index)??peaks[target]).x:-1
        if(after>=0) {
          const f=delta>0?delta/(delta+after):0
          crossings.push(oldTime+f*(r.time-oldTime))
          airborne.push(r.height)
          target++
        }
      }
      if(!(Number.isFinite(r.y+r.x+r.vx+r.vy+r.angle)&&r.vx>0&&r.x>=old))throw Error('Invalid board state')
      if(r.height<-1e-5||r.x>=r.course.arcs.at(-1)!.x)throw Error('Player left course')
      drift=Math.max(drift,Math.abs(r.x-r.course.timeline(r.time).x))
      air=Math.max(air,r.height)
      r.events.length=0
    }
    if(Math.abs(r.time-duration)>=STEP+.00001||drift>=26||air>=43)throw Error('Run outside limits')
    if(test==='apex'&&plan.reference?.holds){
      const recorded=plan.reference.holds
      if(presses.length!==recorded.length||recorded.some((h,i)=>h.start!==presses[i]||h.end!==(releases[i]??duration)))
        throw Error('Preflight and board inputs diverged')
    }
    if(test==='apex'&&(r.smoothLandings!==plan.checked.landings||r.misses))throw Error('Reference route failed')
    if((test==='idle'||test==='held') && chart.tracking && r.score!==0)
      throw Error('Unexpected passive score at '+duration+' seconds with '+test+': '+r.score)
    if(test==='boost'&&duration>39&&r.boosts<3)throw Error('Could not boost')
    policiesDetail[test]={grades,score:r.score,smooth:r.smoothLandings,miss:r.misses,perfect:r.perfect,
      best:r.bestChain,boosts:r.boosts,boostRequests,presses:buttons,heldSeconds:held,
      scoreCard:r.breakdown,liftoffs:r.liftoffs,returns:r.liftLandings,
      metres:r.worldX,meanSpeedKmh:r.worldX*3.6/r.time,topSpeedKmh:r.peakSpeed*3.6,
      crossings,airborne,landings,completed:duration-r.time<STEP+.00001}
    play[test]=r.smoothLandings+'/'+r.contacts
  }
  return {
    tracking:chart.tracking?{path:chart.tracking.path,neural:chart.tracking.neural,
      quality:chart.tracking.quality,agreement:chart.tracking.agreement,decisions:chart.tracking.decisions}:null,
    timing:chart.timing,attacks:chart.attacks,
    sources:plan.peaks.filter(w=>w.start>=0&&w.start<duration).map(w=>w.source),
    duration,bpm,ms,tempo:[percentile(tempi,.1),percentile(tempi,.9)],pulse:chart.pulseConfidence,
    beats:tempo.map(t=>t.time),downbeats:[...chart.downbeats],meter:meter?meter.numerator+'/'+meter.denominator:null,
    bars:chart.bars.map(b=>[b.start,b.end,b.meter.numerator+'/'+b.meter.denominator]),
    phrases:phrases.map(p=>p.start),sections:sections.map(s=>s.start),form:sections.map(s=>s.label),harmonic:phrases.filter(s=>s.harmonicConfidence).map(s=>s.start),
    launches,triggers,cues:chart.cues,crests,links:dynamics,passes,
    checked:plan.checked,valleys:plan.valleys,policies:policiesDetail,intervals,controls:{presses,releases,airtimes},regularGrid:plan.regularGrid,guards:plan.guards,
    smoothing:plan.smoothing,...plan.audit,play,air,drift
  }
}
Object.assign(window,{runFile})
