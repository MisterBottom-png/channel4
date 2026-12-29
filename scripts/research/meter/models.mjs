/** Compare the same modal pulse group statistic on the six excerpts.
 * Neither model times nor labels are used to set a decision threshold. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save,statSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { pulseGroup } from './pulses.mjs'
const [root,dest]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const input='reports/meter/recorded.json'
const r=read(input)
assert.equal(r.n,6)
const models=['small0','final0','allin1','barpointer']
const types=['previous','game',...models]
const audio=r.recordings.map(({key,artist,meter,previous,game})=>{
 const samples=statSync(join(root,'pcm',key+'.f32')).size/8
 assert.ok(Number.isInteger(samples)&&Math.abs(game.ride.seconds*48000-samples)<4.1,key)
 const values={previous:previous.observed,game:game.observed}
 const details={}
 for(const name of models){
   const path=join(root,'predictions',key+'-'+name+'.json')
   const v=read(path)
   assert.ok(Math.abs(v.duration*48000-samples)<.1,key+' '+name)
   values[name]=pulseGroup(v)
   details[name]={hash:digest(file(path)),pulses:v.beats.length,bars:v.downbeats.length,
     meter:v.meter??null,segments:v.form?.length??null}
 }
 return {key,artist,meter,values,details}
})
const accuracy=Object.fromEntries(types.map(k=>{
 const label=audio.map(row=>[row.meter,row.values[k]])
 const correct=label.filter(([n,v])=>n===v).length
 const family=label.filter(([n,v])=>n===v||n===3&&v===6).length
 const three=label.filter(([n,v])=>n===3&&v===n).length
 const five=correct-three
 console.log(k,label.map(x=>x[1]??'-').join(','),correct,family)
 return [k,{correct,family,three,five,balanced:(three/5+five)/2,abstain:label.filter(([,v])=>v==null).length}]
}))
assert.equal(accuracy.previous.correct,r.previous.observed.correct)
assert.equal(accuracy.game.correct,r.game.observed.correct)
const explicit=audio.map(v=>v.details.barpointer.meter)
const result={source:digest(file(input)),protocol:digest(file('scripts/research/meter/MODELS.md')),audio,accuracy,
  explicit:{barpointer:explicit,correct:explicit.filter((v,j)=>parseInt(v)===audio[j].meter).length}}
save(dest,JSON.stringify(result,null,2)+'\n')
