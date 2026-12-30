import {unseal,sha} from './inputs.mjs'
import {chordControl} from './harmony-probes.mjs'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
const [src,root,dest]=process.argv.slice(2)
const {rows,code,split}=unseal(src)
const read=s=>JSON.parse(file(s))
function archive(id){
 const name=id===1?'livery_stable_blues':'st_louis_blues'
 const cal=join(root,'pd',name+'.timing.json'),c=read(cal)
 const shift=read('reports/frame-centre.json').offsetSeconds
 const transform=t=>c.offset+(t-shift)*c.rate
 const source=join(root,'jaah','annotations',name+'.json'),data=read(source)
 const events=[]
 let skipped=0,unknown=0
 for(const [index,s] of data.parts.entries()){
   const n=Number((s.metre||data.metre).split('/')[0])
   const chords=s.chords.flatMap(row=>row.split('|').map(v=>v.trim()).filter(Boolean))
   if(n*chords.length!==s.beats.length){skipped+=s.beats.length;continue}
   for(const [k,part] of chords.entries()){
     const cell=part.split(/\s+/)
     if(n%cell.length){unknown+=n;continue}
     for(const [j,label] of cell.entries()){
       const v=/^([A-G])([b#]?)(?::(7|maj6|9|min|min6|min7))?$/.exec(label)
       if(!v&&label!=='N'){unknown+=n/cell.length;continue}
       const code=v?(({A:9,B:11,C:0,D:2,E:4,F:5,G:7}[v[1]]+(v[2]==='b'?11:v[2]?1:0))%12+(v[3]?.startsWith('min')?12:0)):-1
       const i=k*n+j*n/cell.length
       const end=s.beats[i+n/cell.length]??data.parts[index+1]?.beats[0]
       if(!end)continue
       events.push({start:transform(s.beats[i]),end:transform(end),code})
     }
   }
 }
 return {id,labels:sha(file(source)),affine:sha(file(cal)),events,skipped,unknown,tuning:1200*Math.log2(data.tuning/440)}
}
const tracks=[]
for(const r of rows){
 const a=split==='archive'?archive(r.id):null
 const truth=a?null:chordControl(r.seed,r.id).ref
 const tuning=a?a.tuning:truth.detune*100
 const out={id:r.id,seed:r.seed,seconds:r.seconds,sha:r.sha,tuning,estimate:r.revised.tuning,
    calibration:a?.affine,label:a?.labels,skippedBeats:a?.skipped,otherBeats:a?.unknown}
 for(const test of ['old','revised']){
   let total=0,hit=0,root=0,answered=0,invalid=0,abstain=0
   for(const [k,q] of (r.id==='key'?r[test].key:r[test].chord).entries()){
     const t=k*.2
     let y
     if(a){
       const event=a.events.find(z=>t>=z.start&&t<z.end)
       if(!event)continue
       y=event.code
     }else{
       if(t<.42||t>=truth.total-.42)continue
       if(['noise','single','ambiguous'].includes(r.id))y=-1
       else y=r.id==='key'&&t>=truth.total/2?truth.key2:truth.code
     }
     if(y===-1){invalid++;abstain+=+(q<0);continue}
     hit+=+(q===y);root+=+(q%12===y%12);answered+=+(q>=0);total++
   }
   out[test]={total,hit,root,answered,invalid,abstain}
 }
 tracks.push(out)
}
const groups={}
for(const id of new Set(tracks.map(r=>r.id))){
 const subset=tracks.filter(r=>r.id===id),q=groups[id]={}
 for(const test of ['old','revised']){
   const sum=k=>subset.reduce((a,t)=>a+t[test][k],0)
   const ratio=(a,b)=>sum(b)?sum(a)/sum(b):null
   q[test]={root:ratio('root','total'),family:ratio('hit','total'),coverage:ratio('answered','total'),unknown:ratio('abstain','invalid'),seconds:sum('total')/5}
 }
 console.log(id,...Object.values(q).map(x=>[x.family,x.root,x.coverage,x.unknown,x.seconds].map(t=>t===null?'—':t.toFixed(3)).join(' ')))
}
save(dest,JSON.stringify({code,split,tracks,groups},null,1)+'\n',{flag:'wx'})
