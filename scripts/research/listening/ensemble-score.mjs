/** Blinded scoring. IDs denote only trajectory consistency within a probe.
 * All centers after 120 ms and before duration - 120 ms. Compare with
 * one assignment for the complete example as well as per-frame matching. */
import {join} from 'node:path'
import {readFileSync as file,existsSync as exists} from 'node:fs'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {cases,scene} from './duets.mjs'
import {toneScenes,testTone} from './tone-controls.mjs'
import {pair,quantile} from './metrics.mjs'
import {sha,seal,unseal} from './inputs.mjs'
import {run} from '../../../src/music/pass.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
const [root,dest,cache]=process.argv.slice(2)
const {rows,name,split,code,rate}=unseal(join(root,'index.json'))
const controls=name==='duo'?[...cases(split)]:name==='tones'?(split==='reserve'?[2003,2019,2035,2051]:[113,129,145]).flatMap(start=>toneScenes.map((type,i)=>({type,seed:start+i}))):
 [...(await import('./ensemble-scenes.mjs')).ensembleCases(split)]
assert.equal(rows.length,controls.length)
const source=name==='ensemble'?await import('./ensemble-scenes.mjs'):null
function read(spec){
 if(name==='duo'){
   const {pcm,labels,mid}=scene(spec)
   return {pcm,mid,labels:labels.map(x=>[x.x,x.y])}
 }
 if(name==='tones'){
   const {x:pcm,label}=testTone(spec.seed,spec.type)
   return {pcm,mid:5.3,labels:label.map(x=>[x.lead,x.rival])}
 }
 const {left,right,labels,mid}=source.ensemble(spec)
 return {pcm:run(positionedInput(left,right)).pcm,labels,mid}
}
// Optional scoring-only reference cache. Key by the observations, seed
// order and generator digests. Predictions are always sealed independently.
const proof=sha(JSON.stringify([name,split,controls,rows.map(r=>r.pcm),code['scripts/research/listening/ensemble-scenes.mjs']]))
const pinned=cache&&exists(cache)?unseal(cache):null
if(pinned)assert.equal(proof,pinned.proof)
const refs=pinned?.refs??[]
const result=[]
function optimum(matrix,used=0,i=0){
 if(i===matrix.length)return 0
 let best=optimum(matrix,used,i+1)
 for(let j=0;j<matrix[i].length;j++)if(!(used>>j&1))best=Math.max(best,matrix[i][j]+optimum(matrix,used|1<<j,i+1))
 return best
}
const round=x=>Math.round(x*1e5)/1e5
const group=new Map()
for(const [u,row] of rows.entries()){
 const spec=controls[u],{type,sign}=spec
 const raw=file(join(root,row.id+'.out'))
 assert.equal(row.digest,sha(raw))
 if(!refs[u]){
   const {pcm,mid,labels}=read(spec)
   assert.equal(sha(pcm),row.pcm)
   refs[u]={labels,mid,time:pcm.length/12000}
 }
 const {labels,mid,time}=refs[u]
 const {cases:paths}=deserialize(raw)
 const methods={}
 for(const [model,{ms,lines,role,designation,support,edits}] of Object.entries(paths)){
   const size=labels[0].length
   const matrix=Array.from({length:size},()=>lines.map(()=>0))
   const hist=Array.from({length:10},()=>({n:0,correct:0,support:0}))
   const link=new Map(),edges=[new Map(),new Map()]
   const a={tp:0,ref:0,pred:0,distinct:0,distinctHits:0,switches:0,stretches:0,established:0,stable:0,lead:0,hit:0,decided:0,valid:0,rest:0,extra:0,square:0,ms,edits,all:0}

   for(let f=3;f<labels.length&&f/rate<time-.12;f++){
     const target=labels[f].map((x,i)=>({i,x})).filter(v=>v.x>0).sort((a,b)=>a.x-b.x)
     const pred=lines.map((l,i)=>({i,x:l.pitch[f]})).filter(v=>v.x>0).sort((a,b)=>a.x-b.x)
     const actual=target.map(z=>z.x),est=pred.map(z=>z.x)
     const {matches}=pair(actual,est,.5)
     const unique=actual.filter((x,i)=>!i||x-actual[i-1]>.5)
     a.distinct+=unique.length
     a.distinctHits+=unique.length===actual.length?matches.length:pair(unique,est,.5).matches.length
     a.tp+=matches.length;a.ref+=actual.length;a.pred+=est.length;a.all++
     const primary=labels[f][0]
     if(primary){
        a.lead++
        a.hit+=+(Math.abs(primary-designation[f])<=.5)
        if(role[f]>=0){
          a.decided++
          if(Math.abs(primary-lines[role[f]].pitch[f])<=.5)a.valid++
        }
     }else{
       a.rest++;a.extra+=+(!!designation[f]&&!!role&&role[f]>=0)
     }
     for(const z of target)for(const y of pred)
       matrix[z.i][y.i]+=+(Math.abs(z.x-y.x)<=.5)
     for(const [i,y] of pred.entries()){
       const v=lines[y.i].confidence[f],correct=+matches.some(m=>m.j===i)
       const h=hist[Math.min(9,Math.floor(v*10))]
       h.n++;h.correct+=correct;h.support+=v
       a.square+=(correct-v)**2
     }
     for(const {i,j} of matches){
       const z=target[i]
       if(actual.some((x,l)=>i!==l&&Math.abs(z.x-x)<=1))continue
       const last=link.get(z.i)
       if(last&&f-last.frame<rate*3){
          a.switches+=+(last.slot!==pred[j].i)
          a.stretches++
       }
       link.set(z.i,{frame:f,slot:pred[j].i})
       const d=f/rate-mid
       if(Math.abs(Math.abs(d)-1.5)<=.28){
         const map=edges[+(d>=0)]
         if(!map.has(z.i))map.set(z.i,lines.map(()=>0))
         map.get(z.i)[pred[j].i]++
       }
     }
   }
   a.identity=optimum(matrix)
   if(['overlap','fade','exchange','simultaneous','contrary','cross','four','turn','vibrato','tremolo','harmonics','stereo','unison','opposite','trio'].includes(type)){
     for(let i=0;i<size;i++){
       const active=labels.filter((x,j)=>Math.abs(Math.abs(j/rate-mid)-1.5)<=.28&&x[i]&&
         !x.some((y,k)=>i!==k&&y&&Math.abs(x[i]-y)<=1))
       if(active.length<20)continue
       a.established++
       const [p,q]=edges.map(m=>m.get(i))
       if(p&&q&&p.some((n,k)=>n>=7&&q[k]>=7))a.stable++
     }
   }
   methods[model]={...a,hist}
   const main=name==='duo'&&['overlap','fade','exchange'].includes(type)
   for(const g of ['all',type,...(main?['crossing',sign>0?'up':'down']:[])]){
     if(!group.has(g))group.set(g,{})
     const families=group.get(g)
     const record=families[model]??=[]
     record.push({a,hist})
   }
 }
 result.push({...spec,methods})
}
if(cache&&!pinned)seal(cache,{proof,refs})
const aggregate={}
for(const [key,models] of group){
 const block=aggregate[key]={}
 for(const [method,rows] of Object.entries(models)){
   const count=k=>rows.reduce((s,v)=>s+v.a[k],0)
   const div=(n,d)=>count(d)>0?round(count(n)/count(d)):null
   const hist=rows[0].hist.map((_,j)=>rows.reduce((t,v)=>({n:t.n+v.hist[j].n,correct:t.correct+v.hist[j].correct,support:t.support+v.hist[j].support}),{n:0,correct:0,support:0}))
   const p=count('pred'),r=count('ref'),hits=count('tp')
   const ece=p?round(hist.reduce((s,v)=>s+Math.abs(v.correct-v.support),0)/p):null
   const b=block[method]={n:rows.length,ref:r,predicted:p,hits,p:div('tp','pred'),r:div('tp','ref'),f1:r+p?round(2*hits/(r+p)):null,
     idF1:r+p?round(2*count('identity')/(r+p)):null,unique:div('distinctHits','distinct'),lead:div('hit','lead'),coverage:div('decided','lead'),valid:div('valid','decided'),
     switches:count('switches'),opportunities:count('stretches'),stable:count('stable'),possible:count('established'),edits:count('edits'),rest:count('rest'),extra:count('extra'),
     brier:div('square','pred'),ece,hist,medianMs:quantile(rows.map(v=>v.a.ms))}
   if(['all','crossing','up','down','contrary'].includes(key)||method==='full')console.log(key,method,'F1',b.f1,b.idF1,'switches',b.switches,'stable',b.stable+'/'+b.possible,'lead',b.lead,'attributed',b.valid,b.coverage,b.edits)
 }
}
seal(dest,{name,split,code,scorer:sha(file('scripts/research/listening/ensemble-score.mjs')),prediction:sha(file(join(root,'index.json'))),aggregate,result})
