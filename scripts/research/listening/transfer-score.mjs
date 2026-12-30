/** Sealed, real-recording diagnostics. Reference notes are score-aligned
 * pitches. Dense instrument tags remain unverified.
 * The two violin parts share a code. Measure within-note stability only. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {unseal,sha,seal} from './inputs.mjs'
import {pair,ratio,mean} from './metrics.mjs'
import {FAMILIES} from '../../../src/music/color.ts'
const [obs,predictions,library,lab,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p))
const {rows,settings,mode,input}=unseal(join(predictions,'index.json'))
assert.equal(input,sha(file(join(obs,'index.json'))))
const archive=mode==='pd'||mode==='stlouis'
const wtc=mode==='net'
const labels=wtc?read('reports/tactus/initial.json').transfers:archive?null:read(join(lab,mode+'-labels.json'))
const piano=wtc?read('reports/contour.json').items:[]
const refs={}
const stats=()=>({n:0,hits:0,correct:0,pred:0,sq:0,bins:Array.from({length:10},()=>[0,0,0])})
function observe(p,actual,z,pred){
 const row=p.bins[Math.min(9,Math.floor(z*10))]
 p.n++
 p.hits+=+(pred&&actual)
 p.correct+=+actual
 p.pred+=+pred
 row[0]++;row[1]+=z;row[2]+=+actual
 p.sq+=(z-Number(actual))**2
}
function report(x){
 const err=x.bins.reduce((s,[,b,c])=>s+Math.abs(b-c),0)
 return {...x,precision:ratio(x.hits,x.pred),recall:ratio(x.hits,x.correct),
   f1:ratio(2*x.hits,x.pred+x.correct),ece:ratio(err,x.n),brier:ratio(x.sq,x.n),
   fpr:ratio(x.pred-x.hits,x.n-x.correct)}
}
function labelFrames(r,q){
 const source=file(join(library,mode,'reference',r.id+'.csv'))
 const lab=wtc?labels.find(a=>a.id+''===r.id):labels[r.id]
 refs[r.id]=sha(source)
 assert.equal(refs[r.id],lab.annotation)
 if(!wtc)assert.equal(r.raw,lab.audio)
 else{
   assert.equal(sha(file(join(library,mode,'waves',r.id+'.wav'))),lab.sha256)
   // The archived contour digest names interleaved stereo before the
   // FIR. r.pcm identifies the *other* buffer, 12 kHz mono after the FIR.
   assert.equal(r.raw,piano.find(a=>a.id+''===r.id).pcm)
 }
 const frames=Array.from({length:q.frames},()=>[])
 const notes=[]
 for(const text of source.toString().trim().split(/\r?\n/).slice(1)){
   const [start,end,source,note]=text.split(',').map(Number)
   const a=Math.ceil(start/1764),b=Math.min(q.frames,Math.ceil(end/1764))
   if(b<=a)continue
   const id=notes.push({a,b,note,source})-1
   for(let f=a;f<b;f++)frames[f].push(id)
 }
 return {frames,notes}
}
function direction(values,frames,notes){
 const top=frames.map(ids=>Math.max(0,...ids.map(i=>notes[i].note)))
 const groups=Array.from({length:3},()=>({up:0,down:0,correctUp:0,correctDown:0,answered:0}))
 for(let i=14;i<frames.length-14;i++){
   let l=0,r=0,a=0,b=0,single=true
   for(let j=i-14;j<=i+14;j++){
     if(!top[j])continue
     if(frames[j].length>1)single=false
     if(j<=i){l++;a+=top[j]}
     if(j>=i){r++;b+=top[j]}
   }
   if(l<12||r<12||Math.abs(b*l-a*r)<l*r)continue
   const up=b*l>a*r
   for(const k of [0,single?1:2]){
     const m=groups[k],x=values[i]
     m[up?'up':'down']++
     if(Math.abs(x)<.1||!x)continue
     m.answered++
     if((x>0)===up)m[up?'correctUp':'correctDown']++
   }
 }
 return groups
}
function streamStats(axes,frames,notes,confidence){
 const counts=()=>({hits:0,reference:0,emitted:0})
 const output={...counts(),poly:counts(),switches:0,comparisons:0,resolved:0,unisons:0,observations:0,
   notes:0,stable:0,fragmented:0,top:0,low:0,attacks:0,covered:0}
 const last=new Int8Array(notes.length).fill(-1)
 const prior=new Int32Array(notes.length).fill(-2)
 const hit=new Int32Array(notes.length),changes=hit.slice(),gaps=hit.slice()
 const bins=stats()
 for(let f=0;f<frames.length;f++){
   const ids=frames[f],expected=ids.map(i=>notes[i].note)
   const distinct=Array.from(new Set(expected)).sort((a,b)=>a-b)
   const pitches=axes.map((v,id)=>({id,pitch:v[f]})).filter(x=>x.pitch>0).sort((a,b)=>a.pitch-b.pitch)
   const observed=pitches.map(x=>x.pitch)
   const {matches}=pair(distinct,observed,.5)
   for(const m of distinct.length>1?[output,output.poly]:[output]){
     m.hits+=matches.length
     m.reference+=distinct.length
     m.emitted+=observed.length
   }
   output.observations+=expected.length
   output.unisons+=expected.length-distinct.length
   if(distinct.length){
     output.attacks++
     if(matches.some(m=>m.i===distinct.length-1))output.top++
     if(matches.some(m=>m.i===0))output.low++
   }
   if(confidence)for(const [j,{id}] of pitches.entries()){
     const q=confidence(id,f)
     observe(bins,matches.some(m=>m.j===j),q,q>=.5)
   }
   for(const m of matches){
     const x=distinct[m.i]
     const id=pitches[m.j].id
     if(expected.filter(q=>Math.abs(q-x)<=1).length!==1)continue
     const key=ids[expected.indexOf(x)]
     if(f<=notes[key].a||f>=notes[key].b-1)continue
     output.resolved++;hit[key]++
     if(last[key]!==-1){
       if(f>prior[key]+1)gaps[key]++
       if(f-prior[key]<=4){
         output.comparisons++
         if(id!==last[key]){output.switches++;changes[key]++}
       }
     }
     last[key]=id;prior[key]=f
   }
 }
 for(const [j,v] of notes.entries())if(v.b-v.a>=7){
   output.notes++
   if(hit[j]>=Math.ceil((v.b-v.a-2)*.6)){
     output.covered++
     if(!changes[j])output.stable++
     if(gaps[j])output.fragmented++
   }
 }
 if(confidence)output.support=report(bins)
 return output
}
function bags(id,post,policy,n){
 if(mode!=='stlouis')return []
 const cal=read(join(library,'pd',id+'.timing.json'))
 const center=read('reports/frame-centre.json').offsetSeconds
 const path=join(library,'jaah','annotations',id+'.json')
 refs[id]=sha(file(path))
 const parts=read(path).parts
 const map=t=>cal.offset+(t-center)*cal.rate
 const voice=[]
 for(const [j,l] of parts.entries())if(/vocal/i.test(l.name)){
   const a=Math.max(0,Math.ceil(map(l.beats[0])*25)),b=parts[j+1]?Math.ceil(map(parts[j+1].beats[0])*25):n
   let strict=0,streak=0,max=0,peak=0,total=0
   for(let f=a;f<b;f++){
     const v=post[15*f+5]
     if(v>=policy.strict[5]){strict++;streak++;max=Math.max(max,streak)}
     else streak=0
     peak=Math.max(peak,v);total+=v/255
   }
   voice.push({a,b,peak:peak/255,average:total/(b-a),strict,max,found:max>=5})
 }
 return voice
}
const all=[]
for(const data of rows){
 const raw=file(join(obs,data.id+'.obs')),out=file(join(predictions,data.id+'.out'))
 assert.equal(sha(raw),data.bytes);assert.equal(sha(out),data.prediction)
 const sample=deserialize(raw),pred=deserialize(out)
 const ref=archive?null:labelFrames(data,sample)
 const size=sample.frames
 const track={id:data.id,frames:size,seconds:data.seconds,drums:sample.reports,methods:{},pitch:{},directions:{},ms:data.cost}
 if(ref){
   const {notes,frames}=ref
   for(const g of ['legacy','old','slots'])track.pitch[g]=streamStats(sample[g],frames,notes,g==='slots'?(i,f)=>sample.confidence[i][f]:undefined)
   for(const g of ['simple','prior','direction'])track.directions[g]=direction(sample[g],frames,notes)
 }
 for(const [name,post] of Object.entries(pred)){
   const p=settings[name]
   const cols={}
   for(let c=0;c<7;c++){
     // All classical performances and one archival instrumental are
     // non-singing. We do not have negative instrument tags in jazz.
     if(archive&&(c!==5||mode!=='pd'))continue
     const metric=stats(),high=stats()
     let longest=0,streak=0
     for(let f=0;f<size;f++){
       const actual=!!ref&&ref.frames[f].length>0&&c===(mode==='quartet'?4:2)
       const z=post[15*f+c]
       observe(metric,actual,z/255,z>=p.op[c])
       observe(high,actual,z/255,z>=p.strict[c])
       if(z>=p.strict[c]){streak++;longest=Math.max(longest,streak)}else streak=0
     }
     cols[FAMILIES[c]]={...report(metric),strict:{...report(high),longest}}
   }
   const voiced=stats(),allSlots=stats()
   if(ref)for(let f=0;f<size;f++){
     const pos=sample.slots.map((x,id)=>({id,pitch:x[f]})).filter(x=>x.pitch).sort((a,b)=>a.pitch-b.pitch)
     const q=Array.from(new Set(ref.frames[f].map(i=>ref.notes[i].note))).sort((a,b)=>a-b)
     const {matches}=pair(q,pos.map(x=>x.pitch),.5)
     for(const [i,{id}] of pos.entries()){
       const v=post[15*f+7+id],z=post[15*f+11+id]
       observe(voiced,false,v/255,v>=p.op[13])
       observe(allSlots,matches.some(m=>m.j===i),z/255,z>=128)
     }
   }
   track.methods[name]={...cols,voiceOnLines:report(voiced),valid:report(allSlots),bags:bags(data.id,post,p,size)}
 }
 all.push(track)
}
const sum=(list,fn)=>list.reduce((v,k)=>v+fn(k),0)
function pool(rows){
 const f=k=>sum(rows,r=>r[k])
 const x={...stats(),n:f('n'),hits:f('hits'),correct:f('correct'),pred:f('pred'),sq:f('sq')}
 for(let a=0;a<10;a++)for(let j=0;j<3;j++)x.bins[a][j]=sum(rows,e=>e.bins[a][j])
 return {...report(x),macro:mean(rows.map(v=>v.f1).filter(Number.isFinite))}
}
const summary={count:all.length,seconds:sum(all,r=>r.seconds),pitch:{},directions:{},methods:{},drums:[]}
for(const j of [0,1])summary.drums.push([0,1,2].map(k=>sum(all,x=>x.drums[j][k])))
if(!archive){
 for(const key of ['legacy','old','slots']){
   const records=all.map(t=>t.pitch[key])
   const f=k=>sum(records,v=>v[k])
   const values=Object.fromEntries(Object.keys(records[0]).filter(k=>!['poly','support'].includes(k)).map(k=>[k,f(k)]))
   summary.pitch[key]={...values,precision:ratio(f('hits'),f('emitted')),recall:ratio(f('hits'),f('reference')),
      sourceRecall:ratio(f('hits'),f('observations')),f1:ratio(2*f('hits'),f('reference')+f('emitted')),
      macro:mean(records.map(q=>ratio(2*q.hits,q.reference+q.emitted))),polyF1:ratio(2*sum(records,q=>q.poly.hits),sum(records,q=>q.poly.reference+q.poly.emitted)),
      switchRate:ratio(f('switches'),f('comparisons')),stableCoverage:ratio(f('stable'),f('notes')),
      ...(key==='slots'?{support:pool(records.map(v=>v.support))}:{})}
 }
 for(const key of ['simple','prior','direction']){
   summary.directions[key]=[0,1,2].map(i=>{
     const list=all.map(a=>a.directions[key][i])
     const f=k=>sum(list,v=>v[k])
     const count=f('up')+f('down')
     return {count,balanced:f('up')&&f('down')?.5*(f('correctUp')/f('up')+f('correctDown')/f('down')):null,coverage:ratio(f('answered'),count)}
   })
 }
}
for(const method of Object.keys(settings)){
 const list=all.map(a=>a.methods[method])
 const cols=summary.methods[method]={}
 for(const k of Object.keys(list[0])){
   if(k==='bags'){cols[k]=list.flatMap(x=>x.bags);continue}
   const group=list.map(a=>a[k])
   cols[k]={...pool(group),...(group[0].strict?{strict:pool(group.map(q=>q.strict))}:{})}
 }
 console.log(mode,method,cols.piano?.f1,cols.strings?.f1,cols.singing?.strict.fpr,cols.bags.filter(q=>q.found).length)
}
if(!archive)console.log(mode,'F1',summary.pitch.old.f1,summary.pitch.slots.f1,'directions',summary.directions.direction.map(d=>d.balanced))
seal(dest,{mode,input,predictions:sha(file(join(predictions,'index.json'))),refs,code:sha(file(new URL(import.meta.url))),summary,all})
