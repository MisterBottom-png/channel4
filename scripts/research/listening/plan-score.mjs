/** Score both immutable planning experiments and final browser captures.
 * Use historical cues and the same absolute clocks. No title scoring. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {unseal,seal,sha} from './inputs.mjs'
import {pair,pool,report,mean,quantile} from './metrics.mjs'
import {labels} from './labels.mjs'
const [base,src,out,labs,assets]=process.argv.slice(2)
const {predictions,code,mode,variant}=unseal(src)
const control={}
const baseline={}
for(const path of ['full','archival','blues']){
 const raw=file(join(base,path+'.json'))
 baseline[path]=sha(raw)
 Object.assign(control,JSON.parse(raw).data.tracks)
}
const annotations=labels(labs,assets)
const tracks=[],samples=[]
for(const [i,row] of predictions.entries()){
 const key=row.id,input=control[key]
 const ref=annotations[key]
 const group=ref?.group??row.set
 const record={group,id:'T'+(i+1),seconds:row.duration,code:row.digest}
 const events=ref?.ref?.events?.map(x=>x.time).filter(t=>t>0&&t<row.duration)
 const sections=ref?.ref?.sections?.map(x=>x.time).filter(t=>t>0&&t<row.duration)??ref?.boundaries
 const label=events??sections
 const make=(r,source)=>{
  if(!r||r.failed)return {failed:r?.failed??'missing'}
  const {passes,crests,phrases,launches,cues}=r
  const metrics={}
  const nearest=target=>passes.reduce((x,t)=>Math.abs(t-target)<Math.abs(x-target)?t:x,Infinity)
  function add(name,truth,pred,win){
    if(truth==null||!pred)return
    const a=pair(truth,pred,win)
    samples.push({name,source,group,a})
    metrics[name]=report(a)
  }
  for(const [name,points] of [['sections',r.sections.slice(1)],['phrases',phrases.slice(1)],['proposals',r.proposals]]){
    add(name,sections,points,.5)
    add(name+'3s',sections,points,3)
  }
  add('marker',events,cues.map(x=>x.time),.25)
  add('planned',label,crests.slice(1),.15)
  add('achieved',label,passes.filter(t=>t>.001),.15)
  add('precise',label,passes.filter(t=>t>.001),.07)
  const periods=crests.slice(1).map((t,j)=>t-crests[j])
  const inputs=r.holds?.length??r.controls?.apex?.inputs
  const errors=label?.map(t=>({t,delta:nearest(t)-t}))
  return {metrics,errors,smoothing:r.smoothing,fallback:r.fallback,attempts:r.attempts,suppressed:r.suppressed.length,
    labels:r.sections.length,phrases:phrases.length,lifts:launches.length,guard:r.guards,
    crests:crests.length,maxGap:Math.max(...periods,row.duration-crests.at(-1)),median:quantile(periods),inputs,checked:r.checked,
    launches,zeroJitter:periods.filter((u,j)=>j>1&&Math.abs(u-periods[j-1])<.08&&Math.abs(u-periods[j-2])<.08).length}
 }
 record.control=make(input,'control')
 record.candidate=make(row,'candidate')
 if(row.portal)record.actions=Object.fromEntries([...new Set(row.portal.map(q=>q.action))].map(k=>[k,row.portal.filter(q=>q.action===k).length]))
 tracks.push(record)
 const number=r=>label?.length?['sections','marker','achieved','precise'].map(k=>r.metrics?.[k]?.hits??'-').join('/'):'-'
 const losses=record.control.errors?.flatMap((q,j)=>Math.abs(q.delta)<=.15&&Math.abs(record.candidate.errors?.[j]?.delta)>.15?[q.t]:[])
 console.log(key,group,number(record.control),'→',number(record.candidate),'lifts',record.control.lifts,record.candidate.lifts,
  'crests',record.control.crests,record.candidate.crests,losses?.join(',')||'',record.candidate.failed??'')
}
const sets={}
for(const name of new Set(samples.map(r=>r.name))){
 const groups=['development','diagnostic','jazz','project']
 for(const group of groups){
   const select=source=>samples.filter(r=>r.name===name&&r.source===source&&(group==='project'?['development','diagnostic'].includes(r.group):group===r.group)).map(r=>r.a)
   const aggregate=s=>s.length?{...report(pool(s)),macro:mean(s.map(a=>report(a).f1??0)),n:s.length}:null
   const c=aggregate(select('control')),p=aggregate(select('candidate'))
   if(!c&&!p)continue
   ;(sets[group]??={})[name]={control:c,candidate:p}
   if(group==='project')console.log(name,c?.hits,p?.hits,p?.reference,p?.detected,Number(p?.f1).toFixed(4))
 }
}
seal(out,{mode,variant,baseline,code,sets,tracks,predictions:sha(file(src)),scorer:sha(file('scripts/research/listening/plan-score.mjs'))})
