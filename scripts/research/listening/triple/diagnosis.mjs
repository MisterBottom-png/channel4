/** Reproduce the locked development outputs and check both tolerances.
 * Two deliberately lossy decoding controls test what independence buys.
 * Neither feeds any training step or changes the matching code. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {sha,seal,unseal} from '../inputs.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {held} from '../ghost/nomination.mjs'
import {attach} from '../ghost/duet.ts'
import {lookup,inputs} from '../ghost/confirm.mjs'
import {pack} from '../percussion/forecast.mjs'
import {addStats,stages,newStats,verify} from './capacity.mjs'

const full=()=>({50:newStats(),25:newStats()})
const methods=['stored','f32','i8','winner','shared']
function array(path,digest){
 const u=file(path)
 assert.equal(sha(u),digest)
 return new Float64Array(u.buffer,u.byteOffset,u.byteLength/8)
}
function decode(list,duration,score,cuts){
 let i=0
 const hits=classify(list,duration,()=>score.subarray(i,(i+=3)),cuts)
 assert.equal(i,score.length)
 return pack(hits)
}
function controls(list,duration,scores,cuts,base){
 // Leave the highest logit at a proposal. Independent cutoffs still apply.
 const one=scores.slice()
 for(let j=0;j<one.length;j+=3){
    let high=j
    for(let k=j+1;k<j+3;k++)if(one[k]>one[high])high=k
    for(let k=j;k<j+3;k++)if(high!==k)one[k]=0
 }
 const winner=decode(list,duration,one,cuts)
 // Suppress *between* classes within one 25 ms neighborhood, ordered by evidence.
 // Apply after the official within-class decoder to isolate the extra exclusion.
 const at=new Map(list.map((v,i)=>[v.frame/200,i*3]))
 const p=([k,t])=>scores[at.get(t)+k]
 const kept=[]
 for(const c of [...base].sort((a,b)=>p(b)-p(a))){
    if(!kept.some(t=>t[0]!==c[0]&&Math.abs(t[1]-c[1])<=.0250001))kept.push(c)
 }
 return {winner,shared:kept.sort((a,b)=>a[1]-b[1])}
}
function main(root,cache,stream,tag,output,key){
 const {spec,lock}=held()
 const raw=name=>unseal(join(root,name+'.json'))
 const c=raw(stream),w=raw(tag+'-observed')
 assert.equal(c.lock,lock);assert.equal(w.lock,lock)
 assert.equal(w.original,sha(file(join(root,stream+'.json'))))
 const src=spec.integrity.summary.run+'-predictions'
 assert.equal(spec.measured.predictions,sha(file(join(root,src+'.json'))))
 const oracle=raw(src).observed[spec.key]
 const model=attach(spec.candidate)
 const cuts=model.cuts
 assert.deepEqual(cuts,c.cuts.nominee)
 const source={baseline:spec.payload,bytes:spec.bytes,binary:spec.binary,stages,lock,cuts,
  script:sha(file(new URL(import.meta.url))),matcher:sha(file(new URL('./capacity.mjs',import.meta.url)))}
 const result={},rows={},alignment=raw(tag)
 let proposals=0
 for(const [id,m] of Object.entries(c.records)){
    const b=inputs(root,cache,id)
    const n=b.count
    proposals+=n
    assert.deepEqual([b.source,b.patch,n],[m.source,m.patch,m.n])
    const panel=result[id]=Object.fromEntries(methods.map(k=>[k,full()]))
    const trace=rows[id]={}
    const p={stored:array(join(cache,stream+'-'+id+'.prob'),m.digest).subarray(9*n)}
    const proof=w.measures[id]
    assert.equal(sha(p.stored),proof.int4.digest)
    for(const k of ['i8','f32'])p[k]=array(join(cache,tag+'-'+id+'-'+k+'.prob'),proof[k].digest)
    const path=lookup(root,id)+'-target.json'
    const labels=unseal(path).labels
    assert.equal(sha(file(path)),spec.measured.sets[id].target)
    const old=oracle.events[id]
    let i=0
    for(const {list,row,read} of b.cases()){
       let j=0
       const seen=pack(model.infer(list,row.duration,read,s=>{
          for(const y of s)assert.equal(y,p.stored[3*row.offset+j++])
       }))
       assert.equal(j,row.n*3)
       assert.deepEqual(seen,old[i])
       const clock=list.map(t=>t.frame/200)
       assert.ok(clock.every(t=>t<row.duration))
       const scores=Object.fromEntries(Object.entries(p).map(([m,z])=>[m,z.subarray(3*row.offset,3*(row.offset+row.n))]))
       const decoded=controls(list,row.duration,scores.stored,cuts,seen)
       for(const name of methods){
          const prob=scores[name]??scores.stored
          const calls=decoded[name]??decode(list,row.duration,prob,cuts)
          if(name==='stored')assert.deepEqual(calls,seen)
          for(const t of [50,25]){
             const ledger=scores[name]?trace[name+'_'+t]??=[]:null
             addStats(panel[name][t],labels[i],clock,prob,cuts,calls,t/1000,seen,ledger)
          }
       }
       i++
    }
    assert.equal(i,labels.length)
    for(const name of methods)for(const t of [50,25]){
       const h=verify(panel[name][t])
       if(p[name]){
          const baseline=alignment.table[name==='stored'?'int4':name].sets[id].counts
          const stored=spec.measured.sets[id].counts
          for(let k=0;k<3;k++){
             const v=h.path[k][6]
             assert.equal(h.notes[k],baseline[k][0])
             assert.equal(v+h.unmatched[k],baseline[k][1])
             assert.equal(v,baseline[k][t===50?2:3])
             if(name==='stored')assert.deepEqual(stored[k],baseline[k])
          }
       }
    }
    const a=panel.stored[50],h=a.triple
    console.log(id,a.notes.join('/'),a.spaced.join('/'),h.notes,h.common,h.path.map(t=>t[6]).join('/'),h.matched,h.shared)
 }
 assert.equal(3*proposals,394302)
 const weak=result['stress-dev'].stored[50].weak
 assert.deepEqual(weak,[27,0,328,251,4,0,74])
 const ledger=gzipSync(JSON.stringify({source,rows})+'\n',{level:9})
 const path=join(output,key)
 put(path+'.gz',ledger,{mode:0o600,flag:'wx'})
 seal(path+'.json',{source,proposals,result,perHit:sha(ledger)})
}
if(import.meta.main)main(...process.argv.slice(2))
