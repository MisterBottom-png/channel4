/** Score the previous detectors on independent development excitations.
 * No 75-recording inputs or blinded kits. Matched negatives are mandatory. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from '../inputs.mjs'
import {pair} from '../metrics.mjs'
import {pack} from '../percussion/forecast.mjs'
import {events} from '../percussion/attacks.mjs'
import {schedule,equipment,collide} from './collisions.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {shapeInputs} from '../../../../src/music/hit-shape.ts'
import {attachResponse} from '../../../../src/music/hit-response.ts'
import {transientHead} from '../../../../src/music/hit-model.ts'
import {parameters} from '../../../../src/music/integrity.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
const [root,prior,id,out]=process.argv.slice(2)
assert.ok(['stress-dev','strings-train','strings-dev'].includes(id))
const base=JSON.parse(file('engine/hits.json'))
const spec=join(import.meta.dirname,'../percussion/DECISION.json')
const bank=unseal(spec)
const g=bank.methods[bank.primary]
const old=transientHead(parameters(base.data,base.digest,633),14)
const fit=attachResponse(g)
const tasks=schedule(id)
const stock=equipment(root,prior,tasks[0].fold)
const labels=[],observed=[],rows=[]
let prev
for(const [j,t] of tasks.entries()){
   const {x,base:hash,...tag}=collide(stock,t)
   if(t.withDrums)assert.equal(hash,prev)
   prev=hash
   const {pcm,air}=collectInput(x)
   const seconds=pcm.length/12000
   const candidates=shapeInputs(pcm,12000,air)
   const preds={
      old:pack(classify(candidates,seconds,v=>old(v.subarray(0,41)),base.thresholds)),
      reference:pack(classify(candidates,seconds,fit,g.cuts))}
   labels.push({...tag,duration:seconds})
   observed.push(preds)
   rows.push({j,digest:sha(x),n:candidates.length,seconds,mode:t.mode,negative:!tag.truth.length})
   if(j%24===23)console.log(id,j+1)
}
const reports={}
for(const part of ['all','negative',...new Set(tasks.map(t=>t.mode))]){
   const indices=tasks.map((t,i)=>part==='all'||(part==='negative'?!t.withDrums:t.mode===part)?i:-1).filter(i=>i>=0)
   const tags=indices.map(k=>labels[k])
   const summary={}
   for(const name of ['old','reference']){
      const detections=indices.map(k=>observed[k][name])
      const {body,confusion}=events(tags,detections)
      const splits=['weak','other','turn']
      const sub=Object.fromEntries(splits.map(k=>[k,[0,0,0,0]]))
      for(const [j,t] of tags.entries()){
        const turns=t.actors.filter(a=>a.turn!=null).map(a=>a.turn).sort((a,b)=>a-b)
        for(let k=0;k<3;k++){
          const times=detections[j].filter(q=>q[0]===k).map(q=>q[1])
          const strikes=t.actors.filter(v=>v.kind===k).sort((a,b)=>a.time-b.time)
          const res=pair(strikes.map(a=>a.time),times,.05)
          sub.turn[k]+=times.filter(at=>turns.some(b=>Math.abs(at-b)<=.05)).length
          if(!k)sub.turn[3]+=turns.length
          strikes.forEach((v,i)=>{
             const s=v.weak?sub.weak:sub.other
             s[3]++
             if(res.matches.some(a=>a.i===i))s[k]++
          })
        }
      }
      summary[name]={body,confusion,sub}
   }
   reports[part]=summary
   console.log(id,part,'absent',summary.old.body.missing.byClass.join('/'),summary.reference.body.missing.byClass.join('/'),
     'per-minute',summary.reference.body.missing.rate.toFixed(2))
}
seal(out,{id,rows,reports,script:sha(file(new URL(import.meta.url))),generator:sha(file(new URL('./collisions.mjs',import.meta.url))),
     source:stock.digest,previous:sha(file(spec))})
