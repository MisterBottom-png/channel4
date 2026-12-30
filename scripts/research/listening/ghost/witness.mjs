/** Establish coded and uncoded identity before running any blind trial. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from '../inputs.mjs'
import {unpackNibbles} from './prefix5.ts'
import {attach} from './duet.ts'
const src=id=>new URL(id,import.meta.url)
function test(stream){
 const raw=Buffer.from(stream.data,'base64')
 const update=body=>({data:body.toString('base64'),digest:sha(body)})
 const ok=attach(stream)
 assert.equal(sha(raw),stream.digest)
 assert.equal(ok.bytes,raw.length)
 const damage=change=>{
    const v=raw.slice().map(x=>x)
    change(v)
    assert.throws(()=>attach(update(v)))
 }
 assert.throws(()=>attach({...stream,data:stream.data+'AAAA'}))
 assert.throws(()=>attach({...stream,data:stream.data+'-'}))
 assert.throws(()=>attach({data:'A'.repeat(9916),digest:''}))
 assert.throws(()=>attach({...stream,digest:stream.digest.slice(1)}))
 for(const m of [1,8,90,Math.trunc(raw.length/2),raw.length-1]){
    assert.throws(()=>attach(update(raw.subarray(0,m))))
 }
 damage(v=>v[5]=12)
 damage(v=>v[6]=0)
 damage(v=>v.writeFloatLE(NaN,v.length-4))
 damage(v=>v.writeFloatLE(-1,v.length-8))
 damage(v=>v.writeFloatLE(1,v.length-4))
 return 14
}
function compare(packed,old){
 const plain=Buffer.from(old.wire.data,'base64')
 const enc=Buffer.from(packed.wire.data,'base64')
 assert.equal(enc[5],11)
 assert.equal(plain[5],8)
 assert.equal(enc.length+packed.packed.saved,plain.length)
 const rows=[plain.subarray(0,6)]
 assert.deepEqual(enc.subarray(0,5),plain.subarray(0,5))
 const saved=[]
 let k=6,damaged=test(packed.wire)
 for(let m=0;m<2;m++){
    const start=k,n=enc[k++]
    let cols=0
    for(const byte of enc.subarray(k,k+72))for(let v=byte;v;v>>=1)cols+=v&1
    k+=72+Math.ceil(cols/4)
    rows.push(enc.subarray(start,k))
    const {pos,data}=unpackNibbles(enc,k,cols*n)
    saved.push(data.length-(pos-k))
    for(const bad of [0,17,255]){
       const raw=Buffer.from(enc)
       raw.fill(bad,k,k+8)
       assert.throws(()=>attach({data:raw.toString('base64'),digest:sha(raw)}))
       damaged++
    }
    rows.push(data)
    k=pos+11*n+24
    rows.push(enc.subarray(pos,k))
 }
 rows.push(enc.subarray(k))
 assert.deepEqual(Buffer.concat(rows),plain)
 assert.equal(saved[0]+saved[1],packed.packed.saved)
 return {saved,damaged}
}
if(import.meta.main){
 const [folder,run,original,key,tests,repeat,dest]=process.argv.slice(2)
 assert(key.endsWith(':pack'))
 const unfrozen=key.slice(0,-5),index={}
 const get=id=>{
    const path=join(folder,id+'.json')
    index[id]=sha(file(path))
    return unseal(path)
 }
 const coded=get(run).choices[key],base=get(original).choices[unfrozen]
 const replay=get(repeat+'/transport')
 const verified=get(run+'-verified')
 const policy=get(coded.experiment)
 const score=verified.results[key]
 const proof=compare(coded,base)
 assert.equal(replay.key,key)
 assert.equal(replay.wire,coded.digest)
 assert.equal(replay.size,coded.bytes)
 assert.equal(replay.output,index[run])
 assert.equal(replay.script,sha(file(src('replicate5.py'))))
 assert.equal(coded.policy,index[coded.experiment])
 assert.equal(coded.binary,Buffer.from(coded.wire.data,'base64').length)
 assert.equal(coded.digest,sha(JSON.stringify(coded.wire)+'\n'))
 assert.equal(score.flips,0)
 assert.equal(score.scores,394302)
 assert.equal(verified.source,index[run])
 assert.deepEqual(coded.table,base.table)
 assert.deepEqual(coded.table,policy.results.gate)
 const linked=get(run+'-predictions').observed[key]
 assert.equal(verified.observed,index[run+'-predictions'])
 assert.deepEqual(linked,get(original+'-predictions').observed[unfrozen])
 const perturb=get(tests)
 const results=get(tests+'-outputs')
 assert.equal(perturb.source,index[tests+'-outputs'])
 assert.equal(perturb.code,sha(file(src('sensitivity.mjs'))))
 assert.equal(results.wire,coded.digest)
 assert.equal(perturb.trials.length,27)
 assert.equal(perturb.robust,27)
 assert(perturb.trials.every(t=>t.pass))
 const pilot=Object.fromEntries(['replicate5.py','witness.mjs','sensitivity.mjs','duet-code.py','prefix5.py'].map(k=>[k,sha(file(src(k)))]))
 const record={run,key,proof,pilot,source:index,wire:coded.digest,bytes:coded.bytes,priorBytes:base.bytes,robust:27,verified:index[run+'-verified'],uncoded:base.digest}
 seal(join(folder,dest+'.json'),record)
 console.log(key,proof,'verified',record.bytes,sha(file(join(folder,dest+'.json'))))
}
