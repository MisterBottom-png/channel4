/** A new, secondary intervention on the historical stress panel.
 * Keep the original gain, other hits, clock, random draws, tails and room.
 * Disable only the direct contribution of weak snare strikes, before the
 * non-linear bus. No original file or annotation is changed. */
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {sha,unseal} from '../inputs.mjs'
import {reference} from '../response7/development.mjs'
import {analyse} from '../response7/signal.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {held} from '../ghost/nomination.mjs'
import {schedule,equipment} from '../quiet/collisions.mjs'
import {pack} from '../percussion/forecast.mjs'
import {decoder} from './forecast.mjs'
const [root,dir,privateDir,...arms]=process.argv.slice(2)
const key='stress-dev'
const {runners,lock}=held()
const quiet=join(root,'..','quiet')
const meta=unseal(join(quiet,'ref-'+key+'.json'))
const src=new URL('../quiet/collisions.mjs',import.meta.url)
const original=file(src,'utf8')
assert.equal(sha(original),meta.generator)
// Instrument a verified copy in memory. An unmuted pass must reconstruct
// every original sample exactly, including the floating-point mix bus.
const transform=original.replace(/from '(\.\..+?)'/g,(_,p)=>"from '"+new URL(p,src).href+"'")
 .replace('collide(roster,task)','collide(roster,task,fixedPeak)')
 .replace('const a=strike(x,raw,','const a=strike(weak&&fixedPeak!=null?new Float32Array(x.length):x,raw,')
 .replace('x[j]*=scale/max','x[j]*=scale/(fixedPeak??max)')
 .replace('return {x,base,actors','return {x,max,base,actors')
const {collide}=await import('data:text/javascript;base64,'+Buffer.from(transform).toString('base64'))
const stock=equipment(quiet,join(root,'..','percussion'),'validation')
assert.equal(meta.source,stock.digest)
const ref=reference(root).events.sets[key]
const {tags}=annotated(root,key,ref)
const prior=unseal(join(root,key+'-prior.json'))
assert.equal(prior.lock,lock)
const models={},results=[]
for(const arm of arms){
 assert(['live','t6','t7','strict','whole','snare'].includes(arm))
 if(arm!=='live'&&arm!=='t6')models[arm]=(await decoder(dir,arm)).d
}
function detect(x){
 const pred={}
 if(arms.includes('t6')||arms.includes('live')){
  const {hits,inputs,duration}=analyse(x)
  pred.t6=pack(hits)
  pred.live=pack(runners.predict('next',inputs,duration,x,x))
 }
 for(const [a,d] of Object.entries(models))pred[a]=pack(d.detect(x))
 return pred
}
for(const [i,task] of schedule(key).entries()){
 if(!task.withDrums)continue
 const a=collide(stock,task)
 assert.equal(sha(a.x),meta.rows[i].digest)
 assert.deepEqual(a.truth,tags[i].truth)
 assert(a.max>0)
 const b=collide(stock,task,a.max)
 assert.deepEqual(a.actors,b.actors)
 assert.deepEqual(a.truth,b.truth)
 if(a.actors.some(t=>t.weak))assert.notEqual(sha(a.x),sha(b.x))
 if(arms.includes('t6')){
   const p=detect(a.x)
   assert.deepEqual(p.t6,ref.rows[i].events[1])
   assert.deepEqual(p.live,prior.calls[i])
 }
 results.push({i,digest:sha(b.x),pred:detect(b.x)})
 if(results.length%30===0)console.log(arms,results.length)
}
assert.equal(results.length,120)
save(join(privateDir,'mute-'+arms[0]+'.json'),JSON.stringify(results)+'\n',{flag:'wx'})
