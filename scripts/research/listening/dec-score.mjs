/** Score closed decodes *after* unsealing, no signal input. */
import {unseal,sha} from './inputs.mjs'
import {labels,regular} from './labels.mjs'
import {pair,pool,report,localErrors,completeBars,json,continuity,mean,nearest} from './metrics.mjs'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
const sum=(a,f=s=>s)=>a.reduce((s,x)=>s+f(x),0)
const [src,labs,assets,out]=process.argv.slice(2)
const run=unseal(src)
const annotations=labels(labs,assets)
const results={},sets={},raw={}
const pct=x=>x==null?'—':(100*x).toFixed(2)
const macro=items=>mean(items.filter(Number.isFinite))
const metrics=rows=>Object.fromEntries([...new Set(rows.flatMap(r=>Object.keys(r)))].map(k=>{
  const xs=rows.map(x=>x[k]).filter(Boolean)
  const t=report(pool(xs))
  return [k,{...t,n:xs.length,macro:macro(xs.map(a=>report(a).f1))}]
}))
const cols={beat:.07,beat30:.03,heard:.07,raw:.07,neural:.07,neuralBar:.07,bar:.07,bar30:.03,direct:.07}
for(const [id,r] of Object.entries(run.rows)){
 const lab=annotations[id]
 if(!lab?.beats?.length)continue
 const add=g=>(sets[g]??=[]).push(id)
 add(lab.group)
 if(['development','diagnostic'].includes(lab.group))add('eleven')
 const {inside,end,beats,bars}=regular(lab,r.duration)
 const a=inside(r.beats),db=inside(r.downbeats)
 const bins=r.bins,ix=t=>nearest(r.beats,t)
 const heard=inside(r.beats.filter((t,i)=>bins[i][0]>.14&&bins[i][1]>0))
 const rr=raw[id]={}
 for(const [k,v] of Object.entries({beat:a,beat30:a,heard,raw:inside(r.raw),neural:inside(r.neural),
    ...(bars?.length?{neuralBar:inside(r.neuralBars),bar:db,bar30:db}:{}),...(lab.direct?.length?{direct:a}:{})})){
    rr[k]=pair(k==='direct'?lab.direct:k.toLowerCase().includes('bar')?bars:beats,v,cols[k])
 }
 const hits=new Set(rr.beat.matches.map(m=>m.j))
 const confidence=[0,.14,.4,.65,.86].map((lo,i,edges)=>{
    const hi=edges[i+1]??1.01,ok=t=>bins[ix(t)][0]>=lo&&bins[ix(t)][0]<hi
    const n=sum(a,t=>Number(ok(t)))
    return {lo,n,hits:sum(a,(t)=>Number(ok(t)&&hits.has(nearest(a,t))))}
 })
 const byMode={}
 for(const mode of ['beat','transition','free']){
   const contains=t=>r.timing.some(s=>s.mode===mode&&t>=s.start&&t<s.end)
   byMode[mode]=sum(r.timing.filter(s=>s.mode===mode),s=>s.end-s.start)
   rr[mode+'Grid']=pair(beats.filter(contains),a.filter(contains),.07)
   rr[mode+'Heard']=pair(beats.filter(contains),heard.filter(contains),.07)
 }
 const dur=Math.min(r.duration,end)-Math.max(0,lab.start)
 const grouped=bars?.length&&lab.meter?{
   meter:r.meter,expected:lab.meter,right:r.meter===lab.meter,scoredSeconds:dur,
   seconds:sum(r.bars.filter(s=>s[2]===lab.meter),([l,h])=>Math.max(0,Math.min(h,end,r.duration)-Math.max(l,0,lab.start))),
   covered:sum(r.bars,([l,h])=>Math.max(0,Math.min(h,end,r.duration)-Math.max(l,0,lab.start))),
   ...completeBars(beats,bars,a,db)}:null
 results[id]={group:lab.group,ms:r.ms,duration:r.duration,path:r.path,quality:r.quality,agreement:r.agreement,rate:[r.rawBpm,r.guideBpm,r.bpm],confidence,
   byMode,rests:r.rests,estimated:localErrors(beats,a),continuity:continuity(beats,a),audibleContinuity:continuity(beats,heard),grouped,
   ...Object.fromEntries(Object.entries(rr).map(([k,p])=>[k,report(p)]))}
}
const groups={}
for(const [g,ids] of Object.entries(sets)){
 const rows=ids.map(k=>results[k])
 const bar=rows.map(r=>r.grouped).filter(Boolean)
 const all=(a,k)=>sum(a,r=>r[k])
 const errors=rows.map(r=>r.estimated),time=all(errors,'seconds')
 const get=(k,f)=>Object.fromEntries(Object.keys(rows[0][k]).map(col=>[col,f(rows.map(r=>r[k][col]))]))
 const score=groups[g]={n:ids.length,...metrics(ids.map(id=>raw[id])),byMode:get('byMode',sum),
    continuity:get('continuity',macro),audibleContinuity:get('audibleContinuity',macro),
    confidence:rows[0].confidence.map(({lo},i)=>({lo,n:sum(rows,r=>r.confidence[i].n),hits:sum(rows,r=>r.confidence[i].hits)})),
    errors:{...get('estimated',sum),perMinute:time?60*all(errors,'switches')/time:null},
    grouped:bar.length?Object.fromEntries(['right','scoredSeconds','seconds','covered','complete','available','anchors','similar'].map(k=>[k,all(bar,k)])):null}
 console.log(g,ids.length,...['beat','heard','raw','neural','bar','neuralBar'].map(k=>k+' '+pct(score[k]?.f1)),'switch',score.errors.switches,'complete',score.grouped?.complete??'-')
}
save(out,json({schema:1,source:sha(file(src)),variant:run.variant,groups,tracks:results},2)+'\n',{flag:'wx'})
