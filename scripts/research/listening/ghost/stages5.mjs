/** Attribution after the single lock. Never exports sample data,
 * individual waveforms, label times, or probability sequences. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {pair} from '../metrics.mjs'
import {seal,sha,unseal} from '../inputs.mjs'
import {held} from './nomination.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {pack} from '../percussion/forecast.mjs'
import {inputs,lookup} from './confirm.mjs'
const methods=['reference','next']
function first(p,cut,errors,accepted,found,observed){
 if(found)return 'match'
 if(!p.length)return 'none'
 const score=Math.max(...p)
 if(score+errors<.1)return 'low'
 if(score+errors<cut)return 'below'
 if(score-errors<cut)return 'rounding'
 return accepted?'competed':observed?'suppressed':'invalid'
}
function path(actors,k,calls,frames,P,cut,err=0){
 const clean=actors.filter(t=>t.kind===k).sort((a,b)=>a.time-b.time)
 const times=clean.map(t=>t.time)
 const pred=calls.filter(t=>t[0]===k).map(t=>t[1])
 const {matches}=pair(times,pred,.05)
 const detected=new Set(matches.map(t=>t.i))
 return clean.map((note,j)=>{
    const close=t=>Math.abs(t-note.time)<=.0500001
    const values=frames.flatMap((f,i)=>close(f)?[P(i)]:[])
    assert.ok(values.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
    return first(values,cut,err,pred.some(close),detected.has(j),true)
 })
}
function stages(){
 return {match:0,none:0,low:0,below:0,rounding:0,competed:0,suppressed:0,invalid:0}
}
function array(path,digest,Type){
 const x=file(path)
 assert.equal(sha(x),digest)
 return new Type(x.buffer,x.byteOffset,x.byteLength/Type.BYTES_PER_ELEMENT)
}
function test(root,prior,id,group,lock){
 const p=join(root,id+'.json')
 const pred=unseal(p),body=pred.panels[group]
 assert.equal(pred.lock,lock)
 const q=unseal(join(root,id+'-score.json'))
 assert.equal(q.lock,lock)
 assert.equal(q.forecasts,sha(file(p)))
 const trace=array(p+'.'+group+'.u16',body.trace,Uint16Array)
 const trial=group==='diagnostic'
 const src=trial?join(prior,'..','heldBank','labels.json'):join(prior,'hidden-truth.json')
 const v=unseal(src)
 assert.equal(sha(file(src)),q.panels[group].truth)
 const table=Object.fromEntries(methods.map(m=>[m,{}]))
 for(const [i,t] of body.rows.entries()){
    const s=trial?v.rows[i]:v.labels[i]
    const notes=trial?s.attacks.filter(([k])=>k>=8).map(([k,time])=>({kind:k-8,time})):s.actors
    const frames=Array.from({length:t.n},(_,j)=>trace[10*(t.offset+j)]/200)
    const keys=['all']
    if(s.mode)keys.push('mode-'+s.mode)
    if(s.kit)keys.push('kit-'+s.kit)
    for(const name of methods){
       const column=name==='reference'?4:7
       for(let k=0;k<3;k++){
          const prob=j=>trace[10*(t.offset+j)+column+k]/65535
          const route=path(notes,k,t.outcome[name],frames,prob,pred.cuts[name][k],.500001/65535)
          for(const tag of keys){
             const z=table[name][tag]??=[stages(),stages(),stages()]
             for(const state of route)z[k][state]++
          }
       }
    }
 }
 for(const name of methods){
    for(const [i,row] of q.panels[group].results[name].body.per.entries()){
       const v=table[name].all[i]
       assert.equal(row.hits,v.match)
       assert.equal(row.reference,Object.values(v).reduce((s,n)=>s+n,0))
    }
    console.log(group,name,...table[name].all.map(v=>Object.values(v).join('/')))
 }
 return table
}
function development(root,cache,stream,checks,spec,lock){
 const b=inputs(root,cache,'stress-dev')
 const target=lookup(root,'stress-dev')+'-target.json'
 const labels=unseal(target).labels
 assert.equal(sha(file(target)),spec.measured.sets['stress-dev'].target)
 const ref=unseal(join(root,checks+'-observed.json'))
 const curves=unseal(join(root,stream+'.json'))
 const results=unseal(join(root,checks+'.json'))
 assert.equal(results.lock,lock)
 assert.equal(ref.lock,lock)
 assert.equal(curves.lock,lock)
 const proof=ref.measures['stress-dev']
 const n=b.count
 const data={int4:array(join(cache,stream+'-stress-dev.prob'),curves.records['stress-dev'].digest,Float64Array).subarray(9*n)}
 for(const id of ['i8','f32'])data[id]=array(join(cache,checks+'-stress-dev-'+id+'.prob'),proof[id].digest,Float64Array)
 const cuts=ref.cuts[0]
 const rows=[],summary={}
 const a=unseal(join(root,spec.integrity.summary.run+'-predictions.json')).observed[spec.key]
 for(const [name,y] of Object.entries(data)){
    assert.equal(y.length,3*n)
    assert.equal(sha(y),proof[name].digest)
    summary[name]=stages()
    let i=0,weak=0
    for(const {list,row} of b.cases()){
       let j=3*row.offset
       const calls=pack(classify(list,row.duration,()=>[y[j++],y[j++],y[j++]],cuts))
       assert.equal(j,3*(row.offset+row.n))
       if(name==='int4')assert.deepEqual(a.events['stress-dev'][i],calls)
       const actors=labels[i].actors
       const snares=actors.filter(t=>t.kind===1).sort((a,b)=>a.time-b.time)
       const frames=list.map(q=>q.frame/200)
       const chain=path(actors,1,calls,frames,k=>y[3*(row.offset+k)+1],cuts[1])
       for(let k=0;k<snares.length;k++){
          if(!snares[k].weak)continue
          summary[name][chain[k]]++
          const record=rows[weak]??={case:i,ordinal:k}
          assert.equal(record.case,i);assert.equal(record.ordinal,k)
          record[name]=chain[k]
          weak++
       }
       i++
    }
    assert.equal(weak,684)
    assert.equal(summary[name].match,results.table[name].ghost)
    console.log(name,Object.values(summary[name]).join('/'))
 }
 const switches={}
 for(const id of ['i8','f32']){
    const loss=rows.filter(t=>t[id]==='match'&&t.int4!=='match').length
    const gain=rows.filter(t=>t.int4==='match'&&t[id]!=='match').length
    switches[id]={loss,gain}
 }
 console.log(switches)
 return {rows,summary,switches,precision:results.table,distribution:ref.measures}
}
if(import.meta.main){
 const [root,prior,cache,stream,checks,id]=process.argv.slice(2)
 const {spec,lock}=held()
 const audit=development(root,cache,stream,checks,spec,lock)
 const historic=test(root,prior,'historical','hidden',lock)
 const diagnostic=test(root,prior,'diagnostic','diagnostic',lock)
 seal(join(root,id+'.json'),{lock,audit,historic,diagnostic,code:sha(file(new URL(import.meta.url)))})
}
