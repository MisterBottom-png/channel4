/** Trace exact identities of the 684 weak stress contacts. No label may
 * influence an inference decision. Only the aggregate statistics leave
 * the development folder. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from '../../inputs.mjs'
import {development,paths} from '../../triple/feed.mjs'
import {align} from '../../triple/capacity.mjs'
import {annotated} from '../../triple/prior-dev.mjs'
import {reference} from '../development.mjs'
import {fingerprint} from '../signal.mjs'
const [root,cache,folder]=process.argv.slice(2)
const key='stress-dev'
const {events}=reference(root)
const record=events.sets[key]
const {tags,target}=annotated(root,key,record)
const {raw,path}=paths(root,cache,key)
const source=unseal(path+'.json')
const data=file(raw)
assert.equal(sha(data),source.digest)
const f=new Float32Array(data.buffer,data.byteOffset,data.length/4)
const before=development.slice(0,development.indexOf(key))
const loc=before.reduce((n,k)=>n+unseal(paths(root,cache,k).path+'.json').count,0)
const rows=[]
for(const [i,t] of tags.entries()){
   const obs=record.rows[i].events[1]
   const {offset,n}=source.rows[i]
   const a=align(t.truth,obs,.05)[1],b=align(t.truth,obs,.025)[1]
   for(const hit of t.actors.filter(v=>v.kind===1&&v.weak)){
      const j=a.ref.indexOf(hit.time)
      assert(j>=0&&b.ref[j]===hit.time)
      const candidates=[]
      for(let u=0;u<n;u++){
         const at=f[(u+offset)*362]/200
         const distance=Math.abs(at-hit.time)
         if(distance<=.0500001)candidates.push({i:loc+offset+u,small:distance<=.0250001})
      }
      const near=t.truth.filter(r=>r[0]!==1&&Math.abs(hit.time-r[1])<=.0500001)
      rows.push({hit50:a.found.has(j),hit25:b.found.has(j),candidates,
        kick:near.some(q=>q[0]===0),cymbal:near.some(q=>q[0]===2)})
   }
}
assert.equal(rows.length,684)
assert.equal(rows.filter(x=>x.hit50).length,74)
assert.equal(rows.filter(x=>x.hit25).length,67)
assert.equal(rows.filter(x=>!x.candidates.length).length,27)
assert.equal(rows.filter(x=>!x.candidates.some(q=>q.small)).length,67)
seal(join(folder,'weak.json'),{fingerprint,key,target,code:sha(file(new URL(import.meta.url))),rows})
console.log(rows.length,rows.filter(x=>!x.hit50&&x.hit25).length)
