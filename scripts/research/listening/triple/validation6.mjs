/** Score the exported model with the reference JS scorer. Recreate
 * each of the 27 cutoff combinations from independent same-class
 * outputs and cross-check every statistic used by the search. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from '../inputs.mjs'
import {held,gates} from '../ghost/nomination.mjs'
import {development,batch,priors} from './feed.mjs'
import {annotated} from './prior-dev.mjs'
import {measures} from './effect.mjs'
import {newStats,addStats,verify} from './capacity.mjs'
import {draft} from './wire6.mjs'
const code=k=>sha(file(new URL(k,import.meta.url)))
const keys=[0,1,2],sum=a=>a.reduce((s,n)=>s+n,0)
const table=(obj,f)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,f(v,k)]))
export function criteria(sets,prior){
 const q=gates(sets)
 const counts=development.map(key=>sets[key].counts)
 const caps=development.map((key,i)=>counts[i].map(([n,p,t,,e],k)=>{
    const [y,a,b,,c]=prior[key].counts[k]
    assert.equal(n,y)
    return {hits:t-b,empty:e-c,active:(p-t-e)-(a-b-c)}
 }))
 const bass=sets['stress-dev'].bass
 const tough={safety:q.pass,dense:q.dense.f>=.6603,denseFP:q.dense.extra<=81,
    quiet:q.ghost>=74,empty:q.mix.empty<=29,extra:q.mix.extra-q.mix.empty<=159,
    kick:caps.every(a=>a[0].hits>=0),perClass:caps.flat().every(b=>b.empty<=0&&b.active<=0),bass:bass<=31}
 return {q,tough,bass,pass:Object.values(tough).every(Boolean),target:bass<=20,caps}
}
export function perturb(rows,prior){
 const checks=[]
 for(const k of keys)for(const s of keys)for(const c of keys){
    const shift=[k,s,c]
    const sets=Object.fromEntries(development.map(key=>[key,{
       counts:shift.map((i,j)=>rows[i][key].counts[j]),ghost:rows[s][key].ghost,bass:rows[k][key].bass}]))
    const {q,tough,bass,target,pass}=criteria(sets,prior)
    checks.push({shift,bass,target,tough,...q,pass27:q.pass,passStrict:pass})
 }
 return checks
}
export function vector(r,k){
 const q=r.details[50],a=q.extra?.triple
 const c=r.counts[k]
 return [...c.slice(0,3),c[4],k===1?r.ghost[0]:0,q.recalls.concurrent?.matched[k]??0,
   ...['matched','hallucination','clean'].map(f=>a?.[f][k]??0),
   k===0?q.confusion.bass?.wrong[0]??0:0]
}
export function terse(r){
 return {counts:r.counts,ghost:r.ghost,bass:r.details[50].confusion.bass?.wrong[0]??0}
}
export function joint(sets,exact){
 const present=development.filter(key=>exact[key])
 if(!present.length)return []
 return [50,25].map(d=>{
    const v=Array(8).fill(0)
    for(const key of present){
       const rows=sets[key].details[d].extra.rows
       assert.equal(rows.length,exact[key].length)
       for(const [j,z] of rows.entries()){
          v[0]+=z.all;v[1]+=z.shared;v[2]+=+z.true.every(Boolean)
          if(!exact[key][j])continue
          v[3]+=z.all;v[4]+=z.shared
          for(const k of keys)v[k+5]+=z.found[k]
       }
    }
    return v
 })
}
function verifyScores(root,cache,selection,tag,scan){
 const get=t=>unseal(join(root,t+'.json')),digest=t=>sha(file(join(root,t+'.json')))
 const {lock}=held(),p=get('prior-dev-results')
 const w=get(selection+'-wire'),v=get(selection),test=get(tag+'-observed'),e=get(tag+'-expected')
 const stamp=()=>Object.fromEntries(['validation6.mjs','effect.mjs','capacity.mjs','prior-dev.mjs',
    'choose6.py','wire6.mjs','confirm6.mjs','correction.ts','bands.ts','feed.mjs'].map(k=>[k,code(k)]))
 const scripts=stamp()
 assert.equal(v.algorithm,code('choose6.py'))
 if(v.executor)assert.equal(v.executor,code('join6.py'))
 if(v.placement)assert.equal(v.placement,code('placement6.py'))
 if(v.combined){
    assert.equal(v.combined,code('simul6.py'))
    assert.equal(v.slots,code('slots6.py'))
    for(const [record,hash] of Object.entries(v.inputs)){
       assert.equal(digest(record),hash)
       const t=get(record)
       for(const [key,d] of Object.entries(t.table))assert.equal(v.sources[key],d)
       for(const [k,d] of Object.entries(t.code))assert.equal(code(k),d)
    }
 }
 assert.equal(w.script,code('wire6.mjs'))
 assert.equal(w.choice,digest(selection))
 assert.equal(test.selection,digest(selection+'-wire'))
 assert.equal(test.expected,digest(tag+'-expected'))
 assert.equal(e.selection,test.selection)
 for(const x of [v,test,p,e])assert.equal(x.lock,lock)
 for(const item of [test.codes,e.sources])for(const [k,d] of Object.entries(item))assert.equal(code(k),d)
 const models={}
 for(const [name,rec] of Object.entries(test.observed)){
    const row=w.rows[name],choice=v.chosen[name]
    assert.deepEqual(row,draft(root,root,choice))
    assert.equal(rec.digest,row.digest);assert.equal(rec.flips,0)
    const inputs=choice.banks.map(key=>{
       const [m,mode=v.mode]=key.split('/')
       const fileName=join(scan,m+'-'+mode+'.json'),z=unseal(fileName)
       assert.equal(sha(file(fileName)),v.sources[key])
       for(const [k,d] of Object.entries(z.code))assert.equal(code(k),d)
       return z
    })
    const expected=keys.map(k=>{
       const bank=inputs[k===0?0:1].candidates[k],i=choice.decision[k]
       assert.deepEqual(bank.operations[i],choice.point[k])
       return bank.points[i]
    })
    const levels=keys.map(()=>({})),sets={},float={},traced={},exact={}
    let checked=0
    for(const [i,key] of development.entries()){
       const v=rec.sets[key]
       const {tags,target}=annotated(root,key,v)
       assert.equal(target,p.sets[key].target)
       if(tags[0].added)exact[key]=tags.filter(t=>t.mask===7).map(t=>{
          const simultaneous=t.added.every(q=>q.time===t.added[0].time)
          assert.equal(simultaneous,t.sync===0)
          return simultaneous
       })
       const b=batch(root,cache,key)
       assert.equal(v.rows.length,tags.length)
       const {m}=priors(root,cache,key,b,lock)
       for(const [level,index] of [1,0,2].entries()){
          const t=measures(tags,v.rows.map(r=>r.events[index]))
          for(const k of keys)assert.deepEqual(vector(t,k),expected[k][level][i],name+' '+key+' '+k+' '+level)
          levels[index][key]=terse(t)
          if(index===1)sets[key]={target,...t}
       }
       const f=measures(tags,v.rows.map(r=>r.float))
       float[key]={...terse(f),triple:f.details[50].extra?.triple}
       const scores=file(join(cache,tag+'-'+name+'-'+key+'.tsobs'))
       assert.equal(sha(scores),v.scores)
       const data=new Float64Array(scores.buffer,scores.byteOffset,scores.byteLength/8)
       const totals={25:newStats(),50:newStats()}
       let j=0
       for(const {row,list} of b.cases()){
          const clock=list.map(s=>s.frame/200)
          const block=data.subarray(row.offset*3,(row.offset+row.n)*3)
          for(const d of [25,50])addStats(totals[d],tags[j],clock,block,rec.cuts[1],v.rows[j].events[1],d/1000,m.calls[j])
          checked+=block.length;j++
       }
       for(const d of [25,50]){
          const stats=verify(totals[d])
          assert.deepEqual(stats.path.map(a=>a[6]),sets[key].details[d].body.per.map(o=>o.hits))
       }
       traced[key]=totals
    }
    assert.equal(checked,rec.n)
    const checks=perturb(levels,p.sets)
    const registered=checks.filter(q=>q.pass27).length,strict=checks.filter(q=>q.passStrict).length
    const audit=criteria(levels[1],p.sets)
    assert.equal(registered,27)
    assert(audit.pass)
    const triples=development.slice(-2).map(key=>sets[key].details[50].extra.triple)
    const pooled=table(triples[0],(a,k)=>Array.isArray(a)?
         keys.map(l=>sum(triples.map(t=>t[k][l]))):sum(triples.map(t=>t[k])))
    for(const k of keys){
       assert.equal(pooled.matched[k],choice.stats[k][0])
       assert.equal(pooled.clean[k],choice.stats[k][1])
    }
    const clocks={base:joint(p.sets,exact),trial:joint(sets,exact)}
    if(choice.clock)assert.deepEqual(clocks.trial,choice.clock)
    models[name]={clocks,registered,strict,bytes:row.bytes,digest:rec.digest,checked,error:rec.max,flips:rec.flips,
       sets,float,traced,checks,audit,pooled}
    console.log(name,registered,strict,checked,rec.max,audit.bass,audit.q.ghost,audit.q.dense.f,JSON.stringify(pooled))
 }
 assert.deepEqual(stamp(),scripts)
 seal(join(root,tag+'-analysis.json'),{lock,scripts,prior:digest('prior-dev-results'),
   forecast:digest(tag+'-observed'),selection:test.selection,models})
}
if(import.meta.main)verifyScores(...process.argv.slice(2))
