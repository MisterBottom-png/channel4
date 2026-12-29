/** Ordered one-to-one matching. Prefer more true positives, then smaller
 * absolute timing error. A burst around one reference can only score once. */
export function pair(truth,predicted,tolerance) {
  const n=truth.length,m=predicted.length,w=m+1
  const scores=new Float64Array((n+1)*w),action=new Uint8Array(scores.length)
  const reward=(Math.min(n,m)+1)*(tolerance+.01)
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const k=i*w+j
    scores[k]=scores[k-w]
    if(scores[k-1]>scores[k]){scores[k]=scores[k-1];action[k]=1}
    const d=Math.abs(truth[i-1]-predicted[j-1])
    const match=scores[k-w-1]+reward-d
    if(d<=tolerance+1e-7&&match>scores[k]){scores[k]=match;action[k]=2}
  }
  const matches=[]
  for(let i=n,j=m;i>0&&j>0;){
    const step=action[i*w+j]
    if(step===2){
      const a=truth[--i],b=predicted[--j]
      matches.push({reference:a,detected:b,error:b-a})
    }else if(step===1)j--
    else i--
  }
  return {reference:n,detected:m,matches:matches.reverse()}
}
export function combine(results){
  let reference=0,detected=0
  const matches=[]
  for(const x of results){
    reference+=x.reference
    detected+=x.detected
    matches.push(...x.matches)
  }
  return {reference,detected,matches}
}
export function summary(result){
  const {reference,detected,matches}=result
  const tp=matches.length
  const errors=matches.map(x=>Math.abs(x.error)*1000).sort((a,b)=>a-b)
  return {tp,detected,reference,precision:tp/(detected||1),recall:tp/(reference||1),
    f1:2*tp/((detected+reference)||1),mae:tp?errors.reduce((s,n)=>s+n,0)/tp:null,
    median:tp?errors[Math.floor(tp/2)]:null}
}
function typedEvents(reference,predicted,tolerance){
  const times=(events,kind)=>events.filter(e=>e.kind===kind).map(e=>e.time)
  return combine(['arrival','release'].map(kind=>pair(times(reference,kind),times(predicted,kind),tolerance)))
}
export function scores(song,ref) {
  const {pulseEnd,meter,rawJointTracker:raw}=ref
  const stop=list=>list.filter(t=>t<pulseEnd)
  const seconds=song.bars.reduce((sum,[a,b,m])=>sum+(m===meter?Math.max(0,Math.min(pulseEnd,b)-a):0),0)
  const boundaries=ref.sections.slice(1).map(s=>s.time)
  const estimates=song.sections.slice(1)
  const arrivals=ref.events.filter(e=>e.kind==='arrival').map(e=>e.time)
  const reference=ref.events.map(e=>e.time)
  const times=song.cues.map(e=>e.time)
  return {seconds,pulseEnd,meter:song.meter===meter,
    beats:pair(ref.beats,stop(song.beats),.07),
    downbeats:pair(ref.downbeats,stop(song.downbeats),.07),
    rawBeat:pair(stop(raw.beats),stop(song.beats),.07),
    rawBar:pair(stop(raw.downbeats),stop(song.downbeats),.07),
    sections:pair(boundaries,estimates,.5),
    sectionLoose:pair(boundaries,estimates,3),
    cue:pair(reference,times,.25),
    type:typedEvents(ref.events,song.cues,.25),
    typeLoose:typedEvents(ref.events,song.cues,.5),
    // Crest recall and lift recall have different semantics. A quiet
    // resolution may have its own crest, but is never a mandatory jump.
    crest:pair(reference,song.crests,.15),
    passage:pair(reference,song.passes||[],.15),
    rideClock:pair(song.crests,song.passes||[],.15),
    lift:pair(arrivals,song.triggers,.15),
    clock:pair(song.launches,song.triggers,1/120+.000001)}
}
