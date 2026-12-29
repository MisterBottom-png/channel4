/** Compare published beat trackers against the pre-change release. Input is
 * only the researchers' frame predictions on our own instrumentals. */
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pair,combine,summary} from '../score.mjs'
const folder=process.argv[2]||'research/predictions'
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const {labelled,data}=read('tests/first-holdout.json')
const current=process.argv[4]?read(process.argv[4]).data:null
const models=['original','small0','final0','allin1','barpointer',...(current?['current']:[])]
const results={}
const details=[]
for(const model of models){
  const tracks={}
  for(const {key,ref,group} of labelled){
    const path=join(folder,key+'-'+model+'.json')
    if(!['original','current'].includes(model)&&!existsSync(path))continue
    const song=model==='original'?data.tracks[key]:model==='current'?current.tracks[key]:read(path)
    if(model==='current'&&song.audioSha256!==ref.audioSha256)throw Error('Different audio '+key)
    if(Math.abs(song.duration-data.tracks[key].duration)>.003)throw Error('Different audio '+key)
    const stop=xs=>xs.filter(t=>t<ref.pulseEnd)
    const beats=pair(ref.beats,stop(song.beats),.07)
    const downbeats=pair(ref.downbeats,stop(song.downbeats),.07)
    const border=ref.sections.slice(1).map(s=>s.time)
    const sections=song.sections?pair(border,song.sections.slice(1),.5):null
    const loose=song.sections?pair(border,song.sections.slice(1),3):null
    // Keep untrimmed scores as primary. All-In-One also marks silence
    // edges, so compare only interior predictions in a second analysis.
    const interior=xs=>xs.filter(t=>t>.5&&t<song.duration-.5)
    const trimmed=song.sections?pair(interior(border),interior(song.sections),.5):null
    const wide=song.sections?pair(interior(border),interior(song.sections),3):null
    const groups=[]
    for(let i=1;i<song.downbeats.length;i++){
      const n=song.beats.filter(x=>x>=song.downbeats[i-1]-.02&&x<song.downbeats[i]-.02).length
      groups.push(n)
    }
    const modal=groups.slice().sort((a,b)=>groups.filter(i=>i===b).length-groups.filter(i=>i===a).length)[0]
    const reference=Number(ref.meter.split('/')[0])
    const matchPulse=(ref.meter==='6/8'?2:reference)===modal
    tracks[key]={group,ms:song.ms,beats,downbeats,sections,loose,trimmed,wide,matchPulse,modal,meter:song.meter??null}
    details.push({model,key,ms:song.ms,beats:summary(beats).f1.toFixed(3),
      downbeats:summary(downbeats).f1.toFixed(3),group:modal,
      meter:song.meter||'—',sections:sections?summary(sections).f1.toFixed(3):''})
  }
  for(const set of ['reference','holdout']){
    const t=Object.values(tracks).filter(x=>x.group===set)
    const batch={count:t.length}
    if(!t.length)continue
    for(const f of ['beats','downbeats','sections','loose','trimmed','wide']){
      batch[f]=t.every(x=>x[f])?summary(combine(t.map(x=>x[f]))):null
    }
    batch.matchedCycle=t.filter(x=>x.matchPulse).length
    batch.ms=t.reduce((s,x)=>s+x.ms,0)
    results[model+'-'+set]=batch
  }
}
console.table(details)
console.table(Object.fromEntries(Object.entries(results).map(([k,b])=>[k,{
  n:b.count,beats:b.beats.f1.toFixed(3),bars:b.downbeats.f1.toFixed(3),cycle:b.matchedCycle,sections:b.sections?.f1.toFixed(3),loose:b.loose?.f1.toFixed(3)
}])))
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify({results,details},null,2)+'\n')
