/** Fixed contour protocol and additional frame diagnostics. Each side
 * includes the centre. Abstentions are misses. No fitted time shift. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {unseal,sha} from './inputs.mjs'
const [src,root,dest]=process.argv.slice(2)
const manifest=unseal(join(src,'manifest.json'))
const frozen=JSON.parse(file('reports/contour.json'))
const labels=JSON.parse(file('reports/tactus/initial.json')).transfers
assert.equal(labels.length,39)
assert.deepEqual(labels.map(l=>l.id+'').sort(),manifest.predictions.map(p=>p.id).sort())
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
const pooled=a=>Object.fromEntries(Object.keys(a[0]).map(k=>[k,sum(a,x=>x[k])]))
const ratio=(a,b)=>b?a/b:null
const mean=a=>{const b=a.filter(Number.isFinite);return ratio(sum(b,x=>x),b.length)}
function score(p){
 const {id,frames:n,pcm}=p,l=labels.find(x=>x.id+''===id)
 assert.equal(sha(file(join(root,'waves',id+'.wav'))),l.sha256)
 const prior=frozen.items.find(x=>x.id+''===id)
 assert.equal(prior.pcm,pcm)
 const bytes=file(join(src,id+'.out'))
 assert.equal(sha(bytes),p.digest)
 const {signals,centroid}=deserialize(bytes)
 const content=file(join(root,'reference',id+'.csv'))
 assert.equal(sha(content),l.annotation)
 const top=new Uint16Array(n),low=new Uint16Array(n).fill(1000)
 const count=new Uint8Array(n),pcs=new Uint16Array(n)
 const notes=Array.from({length:n},()=>new Set())
 for(const row of content.toString().trim().split(/\r?\n/).slice(1)){
   const [start,end,_,note]=row.split(',').map(Number)
   for(let i=Math.ceil(start/1764);i<Math.min(n,Math.ceil(end/1764));i++){
     top[i]=Math.max(top[i],note);low[i]=Math.min(low[i],note)
     count[i]++;notes[i].add(note);pcs[i]|=1<<(note%12)
   }
 }
 const dir=()=>({up:0,down:0,correctUp:0,correctDown:0,answered:0})
 const empty=()=>({all:dir(),single:dir(),multi:dir(),rotated:dir(),
   frame:{top:0,voiced:0,octaves:0,pitched:0,hit:0,fp:0,peaks:0,ref:0,low:0,lowRef:0,lowAnswers:0,classes:0,err:0,unvoiced:0,jumps:0}})
 const metrics=Object.fromEntries([...Object.keys(signals),'centroid'].map(k=>[k,empty()]))
 const mark=(a,x,up,q=.1)=>{
    if(up)a.up++;else a.down++
    if(Math.abs(x)>=q&&x!==0){
      a.answered++
      if((x>0)===up)a[up?'correctUp':'correctDown']++
    }
 }
 for(const [name,{lead,bass,rival,chroma}] of Object.entries(signals)){
   const f=metrics[name].frame
   let last=null
   for(let i=0;i<n;i++){
     if(!count[i]){f.unvoiced++;f.fp+=+(lead.presence[i]>.5);last=null;continue}
     const v=lead.pitch[i],d=Math.abs(v-top[i])
     f.pitched++;f.top+=+(d<=.5);f.voiced+=+(v>0);f.octaves+=+(Math.abs(d-12)<=.5)
     if(v)f.err+=d*100
     if(last&&v)f.jumps+=+(Math.abs(v-last)>11)
     last=v
     let c=0
     for(let k=1;k<12;k++)if(chroma[i*12+k]>chroma[i*12+c])c=k
     f.classes+=+!!(pcs[i]&(1<<c))
     if(low[i]<=55){f.lowRef++;if(bass?.pitch[i]){f.lowAnswers++;f.low+=+(Math.abs(bass.pitch[i]-low[i])<=.5)}}
     const pred=new Set([v,bass?.pitch[i],rival?.pitch[i]].filter(Boolean).map(Math.round))
     f.peaks+=pred.size;f.ref+=notes[i].size
     for(const x of pred)if(notes[i].has(x))f.hit++
   }
 }
 const shift=[1,2,3,4].map(f=>Math.round(n*f/5))
 for(let i=14;i<n-14;i++){
   let l=0,r=0,a=0,b=0,c=0,d=0,single=true
   for(let j=i-14;j<=i+14;j++){
     if(j<=i)c+=centroid[j]
     if(j>=i)d+=centroid[j]
     if(!count[j])continue
     if(count[j]>1)single=false
     if(j<=i){l++;a+=top[j]}
     if(j>=i){r++;b+=top[j]}
   }
   if(l<12||r<12||Math.abs(b*l-a*r)<l*r)continue
   const up=b*l>a*r
   for(const kind of ['all',single?'single':'multi']){
     for(const [name,{lead}] of Object.entries(signals))mark(metrics[name][kind],lead.direction[i],up)
     mark(metrics.centroid[kind],d-c,up,0)
   }
   for(const [name,{lead}] of Object.entries(signals))for(const x of shift)mark(metrics[name].rotated,lead.direction[(i+x)%n],up)
 }
 for(const k of ['all','single'])for(const [id,key] of [['legacy','signal'],['centroid','centroid']]){
   const a=metrics[id][k],b=prior.contour[k][key]
   assert.deepEqual([a.up,a.down,a.correctUp,a.correctDown,a.answered],[b.up,b.down,b.upHit,b.downHit,b.answers])
 }
 return {id,metrics}
}
const tracks=manifest.predictions.map(score)
function stats(x){
  const n=x.up+x.down,hits=x.correctUp+x.correctDown
  return {counts:x,balanced:x.up&&x.down?.5*(x.correctUp/x.up+x.correctDown/x.down):null,answers:ratio(hits,x.answered),coverage:ratio(x.answered,n),n}
}
function frame(x){
 return {counts:x,top:ratio(x.top,x.pitched),octaveRate:ratio(x.octaves,x.pitched),meanAbsoluteCents:ratio(x.err,x.voiced),multiF1:ratio(2*x.hit,x.peaks+x.ref),
   bass:ratio(x.low,x.lowRef),bassCoverage:ratio(x.lowAnswers,x.lowRef),voicing:ratio(x.voiced,x.pitched),extra:ratio(x.fp,x.unvoiced),
   pitchClass:ratio(x.classes,x.pitched)}
}
const groups={}
for(const key of Object.keys(tracks[0].metrics)){
 const g=groups[key]={}
 for(const test of ['single','multi','all','rotated','frame']){
  const rows=tracks.map(t=>t.metrics[key][test])
  if(test==='frame')g[test]=frame(pooled(rows))
  else g[test]={...stats(pooled(rows)),macro:mean(rows.map(x=>stats(x).balanced))}
 }
 console.log(key,...['single','multi','all','rotated'].map(k=>k+' '+(g[k].balanced*100).toFixed(2)),...['top','multiF1','bass','pitchClass'].map(k=>k+' '+(g.frame[k]*100).toFixed(2)))
}
save(dest,JSON.stringify({manifest,code:sha(file('scripts/research/listening/contour-score.mjs')),groups,tracks},null,2)+'\n',{flag:'wx'})
