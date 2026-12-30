/** Reproduce losses from the sealed training-source comparison. Inspect
 * only arms with a recorded lost true match. No new score or decision. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {pair} from '../../metrics.mjs'
import {sha,unseal} from '../../inputs.mjs'
import {analyse,fingerprint,revise} from '../signal.mjs'
import {stock,build,conditions} from './probes.mjs'
import {bottom,deep,windows,project,propose} from './experiment.ts'

const [lab,path]=process.argv.slice(2)
const study=unseal(path),data=stock(join(lab,'percussion','stock'))
assert.equal(study.split,'train')
assert.equal(study.stock,data.digest)
assert.equal(study.fingerprint,fingerprint)
for(const [name,digest] of Object.entries(study.sources))assert.equal(sha(file(new URL(name,import.meta.url))),digest)
const kickEvents=events=>events.filter(a=>a.kind==='impact').map(t=>t.peak)
for(const name of conditions){
 const expected=study.results[name][50].full.lost
 if(!expected)continue
 let losses=0
 for(let i=0;i<study.n;i++){
    const clip=build(data,name,i,study.family)
    for(const input of ['base','added']){
       const a=analyse(clip[input])
       const {signal:s}=a,changes=propose(s)
       const truth=input==='base'?clip.truth:clip.truth.concat(clip.target).sort((a,b)=>a-b)
       const old=pair(truth,kickEvents(a.hits),.05).matches
       const after=pair(truth,kickEvents(revise(a,changes)),.05).matches
       const lost=old.filter(m=>!after.some(b=>m.i===b.i))
       losses+=lost.length
       for(const hit of lost){
          const x=bottom(s.pcm)
          const {notes}=windows(s,deep(x))
          const j=s.frames.indexOf(Math.round(hit.detected*200))
          const change=changes.find(q=>q.i===j)
          const at=512+10*s.frames[j]
          const fits=notes.filter(r=>Math.abs(r.t-at)>=640).map(r=>({
              time:s.frames[r.i]/200,share:project(x,at,x,r.t,208,424,true).share
          })).sort((a,b)=>b.share-a.share)
          const template=fits[0]
          const near=t=>Math.abs(t-template.time)<=.0500001
          console.log(JSON.stringify({name,i,input,hit:hit.reference,target:hit.reference===clip.target,
             score:s.scores[3*j],change,template,templateKick:truth.some(near),templateBass:clip.bassTimes.some(near)}))
       }
    }
 }
 assert.equal(losses,expected)
}
