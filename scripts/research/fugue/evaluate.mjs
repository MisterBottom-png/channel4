/** Score events after generation. See PROTOCOL.md for the two different
 * denominators and the conditional randomization control. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { pair,combine,summary } from '../../score.mjs'
import { digest } from '../../benchmark-bundle.mjs'
import { sum,quantile } from '../../statistics.mjs'
const [path,dest,previous,initial,trial,release]=process.argv.slice(2)
const hash=digest(file(path))
assert.equal(hash,'817cf73cc7648c6afa2db02d5321f40fc5043cd7c479d28c4189fe4e95f91295')
const data=JSON.parse(file(path)), keys=Object.keys(data)
const fingerprints=JSON.parse(file('reports/tactus/initial.json')).transfers
const records={previous,initial,trial}
if(release)records.release=release
const comparisons=['phrase','section','cue','typed','passage','launch']
const threshold={phrase:.5,section:.5,cue:.5,typed:.5,passage:.15,launch:.15}
const categories=['cadence','subject']
let seed=6080455
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const draws=Array.from({length:5000},()=>keys.map(id=>1+Math.floor(random()*(data[id].fullBars-1))))
const totals=Object.fromEntries(categories.map(k=>{
  const count=fn=>sum(Object.values(data),r=>fn(r[k]))
  return [k,{labels:count(x=>x.marks),unique:count(x=>x.unique),events:count(x=>x.events.length),
    direct:count(x=>x.direct),excluded:count(x=>x.excluded),rotatedSet:count(x=>x.shifts[0].length)}]
}))
const output={hash,pieces:keys.length,threshold,totals,source:'Algomus expert analysis · doi:10.1162/COMJ_a_00300 · MusicNet timings, Kimiko Ishizaka WTC I. Overlap is not an exhaustive segmentation test.',
  controls:'Every nonzero whole-measure rotation on complete measures. 5000 independent whole-piece draws for reference counts.',versions:{}}
function assess(row,ref,kind){
  const expected=ref[kind],{first,end}=ref
  const projected={
    phrase:row.phrases.slice(1),section:row.sections.slice(1),cue:row.cues.map(x=>x.time),
    typed:row.cues.filter(x=>x.kind===(kind==='cadence'?'release':'arrival')).map(x=>x.time),
    passage:row.passes.slice(1),launch:row.triggers}
  return Object.fromEntries(comparisons.map(k=>{
    const candidates=projected[k].slice().sort((x,y)=>x-y)
    const raw=pair(expected.events,candidates,threshold[k])
    const full=candidates.filter(t=>t>=first&&t<end)
    const shifts=expected.shifts.map(times=>pair(times,full,threshold[k]).matches.length)
    return [k,{raw,shifts}]
  }))
}
for(const [version,filePath] of Object.entries(records)){
 const run=JSON.parse(file(filePath)).data
 assert.equal(run.baseline,version==='previous')
 assert.equal(run.quick,false)
 for(const k of keys){
   const f=fingerprints.find(v=>v.id===k)
   assert.equal(run.tracks[k].audioSha256,f.sha256)
   assert.equal(data[k].annotationHash,f.annotation)
   assert.equal(data[k].firstSubjectDifference,0)
 }
 const results={}
 for(const kind of categories){
   const rows=keys.map(k=>assess(run.tracks[k],data[k],kind))
   const summaryRows={}
   for(const test of comparisons){
     const x=rows.map(r=>r[test])
     const raw=summary(combine(x.map(z=>z.raw)))
     const observed=sum(x,z=>z.shifts[0])
     const mean=sum(x,z=>sum(z.shifts.slice(1))/(z.shifts.length-1))
     const ref=draws.map(draw=>sum(draw.map((d,i)=>x[i].shifts[d])))
     const bounds=[quantile(ref,.025),quantile(ref,.975)]
     const subset={reference:totals[kind].rotatedSet,observed,mean,bounds}
     const each=x.map((z,i)=>({id:keys[i],...summary(z.raw)}))
     summaryRows[test]={raw,subset,each}
   }
   results[kind]=summaryRows
   console.log(version,kind,Object.entries(summaryRows).map(([m,{raw:r,subset:s}])=>m+' '+r.tp+'/'+r.detected+' | '+s.observed+'~'+s.mean.toFixed(1)+' ['+s.bounds+']').join(' · '))
 }
 output.versions[version]={...results,pipeline:run.pipeline}
}
save(dest,JSON.stringify(output,null,2)+'\n')

