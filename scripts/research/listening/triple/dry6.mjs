/** Rehearse transfer plumbing exclusively on two development kits.
 * The assess() call is after the worker leaves. Compare labels and
 * predictions on whole octets of matched interventions. */
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,unseal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {recover} from './parity6.mjs'
import {load} from './correction.ts'
import {mixtures} from './mixtures.mjs'
import {assess} from './judge6.mjs'
import {snapshot} from './lock6.mjs'
const [root,selection,tag,key,blocks='4']=process.argv.slice(2)
const get=k=>unseal(join(root,k+'.json'))
const w=get(selection+'-wire').rows[key]
const stored=get(tag+'-observed').observed[key]
assert.equal(w.digest,stored.digest)
const {spec}=held(),player=load(w.wire)
const before=snapshot()
for(const name of ['kit-dev','add-dev']){
 const data={wire:w.wire,audit:recover(root,w),reference:spec.candidate}
 const worker=new Worker(new URL('./transfer6.mjs',import.meta.url),{workerData:data})
 const raw=[],tags=[],rows=[]
 let offset=0
 try{
    const panel=mixtures(root,name)
    assert.equal(panel.fold,'validation')
    const expected=stored.sets[name].rows
    const base=get(name+'-prior')
    const source=sha(file(join(root,name+'.json')))
    assert.equal(source,base.source)
    for(const {x,tag:t} of panel.cases()){
       const next=once(worker,'message')
       worker.postMessage(x,[x.buffer])
       const [{n,duration,outcome,trace}]=await next
       const i=tags.length
       assert.deepEqual(outcome.base,base.calls[i])
       assert.deepEqual(outcome.test,expected[i].events[1])
       assert.deepEqual(outcome.float,expected[i].float)
       raw.push(trace);rows.push({offset,n,outcome,duration});offset+=n
       tags.push(t)
       if(tags.length===8*Number(blocks))break
    }
 }finally{await worker.terminate()}
 const q=assess({rows,cuts:player.cuts,key:name,count:offset},tags,Float64Array.from(raw.flatMap(a=>Array.from(a))))
 assert.equal(q.book[50].contrast.size,Number(blocks))
 console.log(name,offset,tags.length,q.book[50].contrast.size,JSON.stringify(q.delta.flips))
}
assert.deepEqual(before,snapshot())
