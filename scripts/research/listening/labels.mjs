/** Load only after predictions have been closed. Historical adapter policies
 * from timing/compare.mjs, including the fixed archival transfer clock. */
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {sha} from './inputs.mjs'
const read=p=>JSON.parse(file(p))
export function labels(root,library){
 const labs={}
 for(const [dir,group] of [['annotations','development'],['holdout-labels','diagnostic']]){
   for(const name of ls(join('tests',dir)).filter(x=>x.endsWith('.json')).sort()){
     const ref=read(join('tests',dir,name))
     labs[name.slice(0,-5)]={group,start:-1,openEnd:ref.pulseEnd,beats:ref.beats,bars:ref.downbeats,audio:ref.audioSha256,meter:ref.meter,ref}
   }
 }
 if(!root)return labs
 for(const [name,group,digest] of [
   ['quartet-labels','quartet','8c779d91bfd026991f7bc334b497b48e27b80d67582e289f4f1ccabf039d820e'],
   ['schubert-labels','sonata','42c27b1f9d05f6610b32a1825d01e843a17d3323086fdd9f0a048d21fdaff25d'],
   ['piano-truth','piano','2a1a57a00c0f0a06b5d13418e0c4252e32077974e2413cec92e4b27d5858c002']]){
   const src=file(join(root,name+'.json'))
   assert.equal(sha(src),digest)
   for(const [k,v] of Object.entries(JSON.parse(src)))if(group!=='piano'||v.meter)labs[k]={...v,group}
 }
 for(const key of ['livery_stable_blues','st_louis_blues']){
    const cal=read(join(library,'pd',key+'.timing.json')),cent=read('reports/frame-centre.json')
    const times=arr=>arr.map(t=>cal.offset+(t-cent.offsetSeconds)*cal.rate).filter(t=>t>=0)
    const common={start:0,meter:'4/4',group:'jazz'}
    if(key==='st_louis_blues'){
      const d=join(library,'human/jaah/annotations/beats')
      const rows=file(join(d,ls(d).find(n=>n.endsWith(key+'.beats'))),'utf8').trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number))
      labs[key]={...common,beats:times(rows.map(x=>x[0])),bars:times(rows.filter(r=>r[1]===1).map(x=>x[0]))}
    }else{
      const data=read(join(library,'jaah/annotations',key+'.json'))
      labs[key]={...common,beats:times(data.parts.flatMap(p=>p.beats)),boundaries:times(data.parts.slice(1).map(p=>p.beats[0])),
        bars:times(data.parts.flatMap(p=>p.beats.filter((_,i)=>!(i%Number((p.metre||data.metre).split('/')[0])))))}
    }
 }
 return labs
}
export function regular(label,duration){
 const end=label.openEnd??label.end??duration
 const inside=a=>a.filter(t=>label.openEnd?t<label.openEnd:t>=label.start-.0700001&&t<=end+.0700001)
 return {inside,end,beats:label.beats.filter(t=>t<duration),bars:label.bars?.filter(t=>t<duration)}
}
