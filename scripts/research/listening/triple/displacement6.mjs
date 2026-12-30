/** Measure a change in positive correction support without retraining,
 * changing a cutoff, or modifying previously sealed probabilities. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {pack} from '../percussion/forecast.mjs'
import {development,batch,priors} from './feed.mjs'
import {covered} from './preserve.ts'
import {annotated} from './prior-dev.mjs'
import {measures} from './effect.mjs'
import {terse,criteria,perturb} from './validation6.mjs'

const keys=[0,1,2],windows=[50,25]
function shifts(s,sets){
 return windows.map(d=>{
    const v=[],exact=[],loss=[],extras=[]
    for(const k of development){
       const a=s[k].details[d],b=sets[k].details[d]
       const hits=t=>t.body.per.map(p=>p.hits)
       const fp=t=>t.body.per.map(p=>p.extra)
       loss.push(keys.map(j=>Math.min(0,hits(b)[j]-hits(a)[j])))
       extras.push(keys.map(j=>Math.max(0,fp(b)[j]-fp(a)[j])))
       if(b.extra){
          v.push(b.extra.triple)
          exact.push(...b.extra.rows.filter((_,i)=>sets[k].exact[i]))
       }
    }
    const sum=(rows,get)=>rows.reduce((n,r)=>n+get(r),0)
    return {window:d,triples:keys.map(j=>sum(v,t=>t.matched[j])),common:sum(v,t=>t.same),
        complete:sum(v,t=>t.complete),causal:sum(v,t=>t.causal),exact:exact.length,
        exactCommon:sum(exact,t=>t.shared),exactComplete:sum(exact,t=>t.all),
        losses:keys.map(j=>sum(loss,t=>t[j])),extras:keys.map(j=>sum(extras,t=>t[j]))}
 })
}
function evaluate(root,cache,tag,key,prior,lock){
 const path=join(root,tag+'-observed.json')
 const store=unseal(path),active=store.observed[key]
 assert.equal(lock,store.lock)
 const sets=keys.map(()=>({}))
 const levels=keys.map(()=>keys.map(()=>({})))
 for(const name of development){
    const s=active.sets[name],b=batch(root,cache,name)
    assert.equal(b.source,s.source)
    const {m,scores}=priors(root,cache,name,b,lock)
    const raw=file(join(cache,tag+'-'+key+'-'+name+'.tsobs'))
    assert.equal(s.scores,sha(raw))
    const z=new Float64Array(raw.buffer,raw.byteOffset,raw.byteLength/8)
    const calls=keys.map(()=>keys.map(()=>[]))
    let i=0
    for(const {row,list} of b.cases()){
       const at=3*row.offset,ref=scores.subarray(at,at+3*row.n)
       for(const mode of keys){
          const mask=covered(list,ref,active.cuts[1],mode)
          const tuned=z.slice(at,at+3*row.n)
          for(let j=0;j<mask.length;j++)if(mask[j]&&tuned[j]>ref[j])tuned[j]=ref[j]
          for(const d of keys){
             let pos=0
             const events=pack(classify(list,row.duration,()=>tuned.subarray(pos,pos+=3),active.cuts[d]))
             if(mode===0)assert.deepEqual(events,s.rows[i].events[d])
             calls[mode][d].push(events)
          }
       }
       i++
    }
    const {tags,target}=annotated(root,name,m)
    assert.equal(target,prior[name].target)
    for(const mode of keys)for(const d of keys){
       const t=measures(tags,calls[mode][d])
       levels[mode][d][name]=terse(t)
       if(d===1){
          sets[mode][name]=t
          if(t.details[50].extra)t.exact=tags.filter(v=>v.mask===7).map(v=>v.added.every(q=>q.time===v.added[0].time))
       }
    }
 }
 const results=keys.map(mode=>{
    const summary=criteria(levels[mode][1],prior)
    const checks=perturb(levels[mode],prior)
    const r={mode,pass:summary.pass,gates:checks.filter(u=>u.pass27).length,strict:checks.filter(u=>u.passStrict).length,
       bass:summary.bass,quiet:summary.q.ghost,dense:summary.q.dense,results:shifts(prior,sets[mode])}
    console.log(tag,key,mode,r.pass,r.gates,r.bass,r.quiet,JSON.stringify(r.results[0]))
    return r
 })
 return {source:sha(file(path)),tag,key,digest:active.digest,results}
}
if(import.meta.main){
 const [root,cache,save,...names]=process.argv.slice(2)
 const {lock}=held(),p=unseal(join(root,'prior-dev-results.json'))
 assert.equal(p.lock,lock)
 const data=names.map(s=>evaluate(root,cache,...s.split('/'),p.sets,lock))
 seal(join(root,save+'.json'),{lock,data})
}
