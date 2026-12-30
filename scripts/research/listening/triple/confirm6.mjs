/** Forward pass on the full development suite with the same prediction
 * route that runs in the browser. The target files are never opened. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {sha,seal,unseal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {load} from './correction.ts'
import {BOTTOM} from './low-pitch.ts'
import {classify} from '../../../../src/music/transients.ts'
import {pack} from '../percussion/forecast.mjs'
import {batch,development} from './feed.mjs'

const stamp=()=>Object.fromEntries(['correction.ts','preserve.ts','bands.ts','low-pitch.ts','low-cache.mjs','colour.ts','colour-cache.mjs','feed.mjs','confirm6.mjs','wire6.mjs']
   .map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
export function cuts3(base){
 const cuts=[-1,0,1].map(a=>base.map(p=>Math.fround((Math.round(p*100)+a)/100)))
 assert.deepEqual(cuts[1],base)
 return cuts
}
function test(root,cache,wire,tag){
 const {spec,lock}=held()
 const path=join(root,wire+'.json'),prior=join(root,tag+'-expected.json')
 const v=unseal(path),e=unseal(prior)
 assert.equal(e.selection,sha(file(path)))
 assert.equal(e.lock,lock)
 const codes=stamp()
 for(const [k,d] of Object.entries(e.sources))assert.equal(sha(file(new URL(k,import.meta.url))),d)
 const observed={}
 for(const [name,sets] of Object.entries(e.models)){
    const {wire:stored,binary,bytes,digest}=v.rows[name]
    const raw=JSON.stringify(stored)+'\n'
    assert.equal(bytes,Buffer.byteLength(raw));assert.equal(digest,sha(raw))
    const m=load(JSON.parse(raw))
    assert.equal(m.bytes,binary)
    const saved=Buffer.from(stored.data,'base64')
    assert.deepEqual(saved.subarray(0,spec.binary),Buffer.from(spec.candidate.data,'base64'))
    const cuts=cuts3(m.cuts)
    const rec=observed[name]={cuts,digest,sets:{},max:0,n:0,flips:0}
    for(const key of development){
       const b=batch(root,cache,key),match=sets[key]
       assert.equal(match.source,b.source)
       const scratch=file(join(cache,tag+'-'+name+'-'+key+'.obs'))
       assert.equal(sha(scratch),match.scores)
       let low
       if(m.pitchBank){
          const proof=unseal(join(root,key+'-low.json'))
          const buf=file(join(cache,key+'.low'))
          assert.equal(proof.source,b.source)
          assert.equal(sha(buf),proof.digest)
          for(const [k,d] of Object.entries(proof.code))assert.equal(sha(file(new URL(k,import.meta.url))),d)
          low=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
          assert.equal(low.length,BOTTOM*b.count)
       }
       const data=new Float64Array(scratch.buffer,scratch.byteOffset,scratch.byteLength/8)
       const n=b.count*3
       assert.equal(data.length,2*n)
       const scores=new Float64Array(n),rows=[]
       let cursor=0
       for(const {list,row,read} of b.cases()){
           assert.equal(cursor,row.offset*3)
           let pos=row.offset
           const view=low?(frame,f,at)=>{
              assert.equal(frame,list[pos-row.offset].frame)
              f.set(low.subarray(pos*BOTTOM,++pos*BOTTOM),at)
           }:undefined
           const official=pack(m.infer(list,row.duration,read,s=>{
              for(const p of s){
                 assert(Number.isFinite(p)&&p>=0&&p<=1)
                 const delta=Math.abs(data[cursor]-p)
                 rec.max=Math.max(rec.max,delta)
                 for(const set of cuts)rec.flips+=Number((p>=set[cursor%3])!==(data[cursor]>=set[cursor%3]))
                 scores[cursor++]=p
              }
           },view))
           if(low)assert.equal(pos,row.offset+row.n)
           assert.equal(cursor,3*(row.offset+row.n))
           function decode(table,start,c){
              let at=start+row.offset*3
              return pack(classify(list,row.duration,()=>table.subarray(at,(at+=3)),c))
           }
           const events=cuts.map(c=>decode(scores,0,c))
           assert.deepEqual(official,events[1])
           for(let k=0;k<3;k++)assert.deepEqual(decode(data,0,cuts[k]),events[k])
           rows.push({events,float:decode(data,n,m.cuts)})
       }
       assert.equal(cursor,n)
       rec.n+=n
       rec.sets[key]={source:b.source,patch:b.patch,scores:sha(scores),rows}
       put(join(cache,tag+'-'+name+'-'+key+'.tsobs'),scores,{flag:'wx',mode:0o600})
       console.log(name,key,cursor,rec.max,rec.flips)
    }
    assert.equal(rec.flips,0)
    assert(rec.max<2e-6)
 }
 assert.deepEqual(stamp(),codes)
 seal(join(root,tag+'-observed.json'),{lock,selection:e.selection,expected:sha(file(prior)),codes,observed})
}
if(import.meta.main)test(...process.argv.slice(2))
