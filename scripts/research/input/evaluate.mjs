import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { digest } from '../../benchmark-bundle.mjs'
import { offsets,quantile,sum } from '../../statistics.mjs'
const [path,dest]=process.argv.slice(2)
const raw=JSON.parse(file(path))
for(const [p,hash] of Object.entries(raw.hashes))assert.equal(digest(file(p)),hash,p)
const result={source:raw.hashes,browser:raw.browser,notes:[
  'Each version follows its own reference dive times. No boost. Time shift and subsampling induce no corrective button changes.',
  'Ratios compare points to that version on the same recordings with no perturbation. Measures normalized to one run over the set.',
  'A simulated audio device supplies the output time. A frame event measures the first frame to cross a crest, before display scanout. Times in ms.'
],systems:{}}
for(const [id,tracks] of Object.entries(raw.systems)){
  const cold=JSON.parse(file('reports/'+id+'.json')).data.tracks
  assert.deepEqual(Object.keys(tracks),Object.keys(cold))
  const songs=Object.values(tracks)
  const time=sum(songs,x=>x.duration)
  const contacts=Object.values(cold).flatMap(x=>x.controls.presses.slice(1).map((t,i)=>t-x.controls.presses[i]))
  const h=Object.values(cold).flatMap(x=>x.controls.presses.map((t,i)=>(x.controls.releases[i]??x.duration)-t))
  const distribution=x=>({count:x.length,min:Math.min(...x),p05:quantile(x,.05),median:quantile(x),p95:quantile(x,.95),max:Math.max(...x),
    below1500:sum(x,t=>+(t<1.5-1e-8)),below2000:sum(x,t=>+(t<2-1e-8))})
  const trials={},frames={}
  const same=Object.keys(tracks).filter(k=>tracks[k].sameCrests)
  const replay=Object.keys(tracks).filter(k=>tracks[k].replayMatches)
  const different=Object.keys(tracks).filter(k=>!same.includes(k)||!replay.includes(k))
  const normalize=x=>Math.round(x*1e4)/1e4
  const control=sum(songs,x=>x.trials.delay0[0].score)
  const counts={}
  for(const name of Object.keys(songs[0].trials)){
    const cases=songs.flatMap(s=>s.trials[name])
    const n=cases.length/songs.length
    assert.ok(n===1||n===4)
    const total=k=>sum(cases,r=>r[k])/n
    const values=songs.flatMap(s=>s.trials[name].map(r=>r.score/s.trials.delay0[0].score))
    trials[name]={runs:cases.length,repeats:n,presses:total('presses'),rate:60*total('presses')/time,held:total('held')/time,
      ratio:total('score')/control,medianRatio:quantile(values),p05Ratio:quantile(values,.05),p95Ratio:quantile(values,.95),
      ...Object.fromEntries(['score','clean','perfect','miss','contact','tip','liftContacts','liftTip','early','within','measured','targets'].map(k=>[k,total(k)])),
      maxClock:Math.max(...cases.map(x=>x.maxMs))}
  }
  for(const [name,{fps,buffer,age,stall}] of Object.entries(songs[0].frames)){
    const cases=songs.map(s=>s.frames[name])
    const stats=k=>offsets(cases.flatMap(x=>x[k].map(t=>t/1000)))
    const first=stats('first'),lifts=stats('lifts')
    const targets=sum(cases,x=>x.targets),arrivals=sum(cases,x=>x.arrivals)
    frames[name]={runs:cases.length,fps,buffer,stampAge:age,stall,targets,arrivals,first,lifts,missing:targets-first.measured,
      missedLifts:arrivals-lifts.measured,scoreRatio:sum(cases,x=>x.score)/control}
  }
  for(const [key,row] of Object.entries(tracks)){
    const orig=cold[key].policies.apex
    assert.equal(row.hash,cold[key].audioSha256)
    assert.equal(row.duration,cold[key].duration)
    counts[key]={bundled:row.bundled,tracking:row.tracking,sameCrests:row.sameCrests,sameReplay:row.replayMatches,
      coldScore:orig.score,baseScore:row.trials.delay0[0].score,
      absoluteError:row.trials.delay0[0].maxMs,
      retainedByCondition:Object.fromEntries(Object.entries(row.trials).map(([v,group])=>[v,normalize(sum(group,x=>x.score)/group.length/row.trials.delay0[0].score)]))}
  }
  result.systems[id]={count:songs.length,duration:time,matchingCrests:same.length,matchingScores:replay.length,different,interval:distribution(contacts),hold:distribution(h),
    trials,frames,perSong:counts}
  console.log(id,same.length,replay.length,different)
  console.table(Object.fromEntries(Object.entries(trials).map(([k,x])=>[k,{rate:normalize(x.rate),retained:normalize(x.ratio),median:normalize(x.medianRatio),miss:x.miss,tips:x.tip}])))
  console.table(Object.fromEntries(Object.entries(frames).map(([k,x])=>[k,{median:normalize(x.first.median),abs95:normalize(x.first.p95),max:normalize(x.first.max),delivered:x.first.onTime+'/'+x.targets}])))
}
if(dest)save(dest,JSON.stringify(result,null,2)+'\n')
