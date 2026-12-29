import { DIRECT } from '../src/audit.ts'

export const sum=(xs,get=x=>x)=>xs.reduce((s,x)=>s+get(x),0)
export function quantile(values,f=.5){
  if(!values.length)return null
  const sorted=values.slice().sort((x,y)=>x-y),k=f*(sorted.length-1)
  return sorted[Math.floor(k)]+(k%1)*(sorted[Math.ceil(k)]-sorted[Math.floor(k)])
}
export function offsets(samples){
  const n=samples.length,ms=samples.map(x=>1000*x),abs=ms.map(Math.abs)
  return {measured:n,early:ms.filter(x=>x<0).length,
    onTime:abs.filter(x=>x<=70).length,median:quantile(ms),medianAbsolute:quantile(abs),
    average:n?sum(ms)/n:null,mae:n?sum(abs)/n:null,p95:quantile(abs,.95),max:quantile(abs,1)}
}
const gain=(xs)=>({count:xs.length,top:xs.filter(x=>Math.abs(x.phase)<.18).length,
  uphill:xs.filter(x=>x.slope>=-.085).length,phase:quantile(xs.map(x=>x.phase))})
export function playability(tracks){
  const names=Object.keys(tracks),songs=Object.values(tracks)
  const seconds=sum(songs,r=>r.duration),crests=sum(songs,r=>r.crests.length)
  const perSong=names.map((key,i)=>{
    const row=songs[i],frames=row.policies.apex
    return {key,seconds:row.duration,crests:row.crests.length,presses:frames.presses,
      rate:frames.presses*60/row.duration,landings:frames.smooth,misses:frames.miss,perfect:frames.perfect,
      lifts:row.launches.length,hold:frames.heldSeconds/row.duration,guardedWaves:new Set(row.guards.map(x=>x.time)).size,
      smoothing:row.smoothing,regularGrid:row.regularGrid,fallback:row.fallback,
      actual:offsets(frames.crossings.slice(1).map((v,j)=>v-row.crests[j+1]))}
  })
  const results={}
  for(const name of Object.keys(songs[0].policies)){
    const cases=songs.map(r=>r.policies[name])
    // Compare the i-th crossing with the i-th target. No greedy nearest
    // neighbour or offset optimization. Report absent final crossings.
    const delta=cases.flatMap((v,i)=>v.crossings.slice(1).map((x,j)=>x-songs[i].crests[j+1]))
    const received=cases.flatMap(x=>x.landings)
    const total=k=>sum(cases,r=>r[k])
    const score=total('score')
    results[name]={completed:cases.filter(r=>r.completed).length,
      smooth:total('smooth'),miss:total('miss'),perfect:total('perfect'),points:score,
      rate:total('presses')*60/seconds,boostRate:total('boostRequests')*60/seconds,hold:total('heldSeconds')/seconds,
      presses:total('presses'),boosts:total('boosts'),boostRequests:total('boostRequests'),
      contacts:gain(received),lifts:gain(received.filter(x=>x.lift)),regular:gain(received.filter(x=>!x.lift)),
      clock:offsets(delta),targets:crests-songs.length,missing:crests-songs.length-delta.length}
  }
  const clock=offsets(songs.flatMap(s=>s.triggers.map((t,i)=>t-s.launches[i])))
  const safeguards={guards:{},guardedCharts:0,guardedWaves:0,regularGrid:0,smoothing:[0,0,0],fallback:0,suppressed:0,retried:0,attempts:0}
  const outliers=[],byType={}
  for(const [key,r] of Object.entries(tracks)){
    const g=safeguards
    g.smoothing[r.smoothing]++
    g.retried+=Number(r.attempts>1)
    g.attempts+=r.attempts
    g.suppressed+=r.suppressed.length
    g.regularGrid+=+r.regularGrid
    g.fallback+=+r.fallback
    g.guardedCharts+=Number(!!r.guards.length)
    g.guardedWaves+=new Set(r.guards.map(l=>l.time)).size
    for(const a of r.guards)g.guards[a.parameter]=(g.guards[a.parameter]||0)+1
    for(const a of r.links){
      const stat=byType[a.type]??={total:0,aligned:0,shifted:0,unpaired:0,sacrificed:0}
      stat.total++
      stat[a.status]++
      const lost=a.removed||Math.abs(a.initial)<=DIRECT&&a.status!=='aligned'
      if(lost)stat.sacrificed++
      if(lost||a.status!=='aligned'&&a.type!=='bar')outliers.push({key,...a,lost})
    }
  }
  return {count:songs.length,seconds,crests,interval:quantile(songs.flatMap(s=>s.intervals)),
    maxHeight:Math.max(...songs.map(s=>s.air)),maxDrift:Math.max(...songs.map(s=>s.drift)),
    lifts:sum(songs,r=>r.launches.length),clock,results,perSong,safeguards,byType,outliers}
}
