/** Post-lock analysis. Check the original predictions on every
 * historical case and score false-alarm substitutions by clip, class
 * and tolerance. No labels or prediction data are used in selection. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {seal,sha,unseal} from '../inputs.mjs'
import {historical,fresh,stress,dense,wire} from '../ghost/replicas.mjs'
import {groups,interventions} from '../ghost/evidence.mjs'
import {newStats,addStats,verify} from './capacity.mjs'
import {measures} from './effect.mjs'
import {fixed} from './lock6.mjs'
import {forecast,novel,panels} from './transfer6.mjs'
import {confidence,interval} from './contrasts6.mjs'
export const alternatives=['base','float','test']
const hash=f=>sha(file(f))
function previous(root,key,p){
 if(key===novel)return
 const name=key==='diagnostic'?key:historical.includes(key)?'historical':
          [stress,dense].includes(key)?'newseeds':'fresh'
 const path=join(root,'..','ghost',name+'.json')
 const earlier=unseal(path).panels[key]
 assert.deepEqual(p.source,earlier.source)
 assert.equal(p.rows.length,earlier.rows.length)
 for(const [j,{n,duration,digest,outcome}] of p.rows.entries()){
    const b=earlier.rows[j]
    assert.equal(n,b.n)
    assert.equal(duration,b.duration)
    assert.equal(digest,b.digest)
    assert.deepEqual(outcome.base,b.outcome.next)
 }
 return hash(path)
}
function targets(root,p,path){
 const {key,rows,source}=p
 const prev=join(root,'..','percussion')
 if(key==='diagnostic'){
    const f=join(prev,'..','heldBank','labels.json')
    const ref=unseal(f)
    assert.equal(ref.source,source.reference)
    const family=['bass','guitar','piano','synth','strings','singing','speech','other']
    return {truth:hash(f),tags:ref.rows.map((r,i)=>({mode:r.kind,duration:rows[i].duration,
        actors:r.attacks.map(([k,time])=>k>=8?{kind:k-8,time}:{kind:3+k,time,family:family[k]}),
        truth:r.attacks.filter(([k])=>k>=8).map(([k,t])=>[k-8,t])}))}
 }
 if(historical.includes(key)){
    const f=join(prev,key+'-truth.json'),labels=unseal(f)
    assert.equal(labels.proof,hash(join(prev,'blind-output.json')))
    assert.equal(labels.prior,source.reference)
    return {truth:hash(f),tags:labels.labels.map((r,i)=>({...r,duration:rows[i].duration}))}
 }
 assert(key===novel||fresh.includes(key))
 const book=unseal(path+'.targets')
 assert.equal(book.lock,p.lock)
 assert.equal(book.source,hash(path))
 const tags=book.rows.map((r,i)=>{
    const actors=r.actors.map(x=>x.kind===9?{...x,family:x.articulation||'strings'}:x)
    return {...r,actors,duration:rows[i].duration}
 })
 return {truth:hash(path+'.targets'),tags}
}
function describe(key,tags,calls,stats){
 const {details,counts}=measures(tags,calls)
 const out={}
 for(const d of [25,50]){
    const data=details[d],z=verify(stats[d])
    assert.deepEqual(data.body.per.map(t=>t.hits),z.path.map(p=>p[6]))
    const tol=d/1000
    const {by}=groups(tags,calls,tol)
    const coupling=key===wire?interventions(tags,calls,tol):undefined
    const kits={}
    if(data.extra){
       for(const name of new Set(tags.map(t=>t.kit))){
          const indices=tags.flatMap((x,i)=>x.kit===name?[i]:[])
          const q=measures(indices.map(i=>tags[i]),indices.map(i=>calls[i])).details[d]
          kits[name]={triple:q.extra.triple,rows:q.extra.rows}
       }
    }
    out[d]={...data,by,coupling,z,kits}
 }
 return {counts,out}
}
export function assess(p,tags,arr){
 const models={},book={},stats={},incidents={}
 const {rows,cuts,key,count}=p
 assert.equal(tags.length,rows.length)
 assert.equal(arr.length,10*count)
 for(const name of alternatives){
    stats[name]={25:newStats(),50:newStats()}
    incidents[name]={25:[],50:[]}
 }
 const delta={count:0,flips:[0,0,0],max:[0,0,0]}
 let offset=0
 for(const [j,row] of rows.entries()){
    const {outcome,n}=row
    assert.equal(row.offset,offset)
    const clock=Array.from({length:n},(_,i)=>arr[10*(offset+i)]/200)
    const score=alternatives.map((_,k)=>Float64Array.from({length:3*n},(_,i)=>
         arr[(offset+Math.floor(i/3))*10+1+3*k+i%3]))
    for(let i=0;i<3*n;i++){
       const k=i%3,cut=cuts[k]
       const v=score[1][i],w=score[2][i]
       delta.flips[k]+=Number((v>=cut)!==(w>=cut));delta.count++
       delta.max[k]=Math.max(delta.max[k],Math.abs(v-w))
    }
    for(const [i,name] of alternatives.entries())for(const d of [25,50]){
       const ticks=[]
       addStats(stats[name][d],tags[j],clock,score[i],cuts,outcome[name],d/1000,outcome.base,ticks)
       incidents[name][d].push({active:+!!tags[j].truth.length,errors:ticks[0].errors})
    }
    offset+=n
 }
 assert.equal(offset,count)
 for(const name of alternatives){
    models[name]=describe(key,tags,rows.map(r=>r.outcome[name]),stats[name])
    const r=models[name].out[50]
    console.log(key,name,r.body.total.hits,r.body.total.f1,r.body.missing.count,r.body.total.extra-r.body.missing.count,
       r.z.triple.matched,r.z.triple.shared)
 }
 for(const d of [25,50]){
    const a=models.base.out[d],b=models.test.out[d]
    const paired=interval(key,a,b)
    const strata=Object.keys(a.kits).map(k=>[a.kits[k].rows,b.kits[k].rows])
    const contrast=strata.length?confidence(strata):null
    book[d]={paired,contrast}
 }
 if(key==='diagnostic'||key==='hidden'){
    const d=key==='diagnostic',b=models.base.out[50]
    assert.equal(b.body.trials,d?540:1080)
    assert.equal(b.body.missing.count,d?16:7)
    assert.equal(b.body.total.extra-b.body.missing.count,d?70:102)
    if(d){
       assert.equal(b.body.per[2].reference,127);assert.equal(b.body.per[2].hits,25)
    }else{
       assert.equal(b.body.per[1].reference,319);assert.equal(b.body.per[1].hits,148)
       assert.equal(b.by['mode/triple'].reference[1],72)
       assert.deepEqual(b.by['mode/triple'].tp,[62,32,53])
    }
 }
 return {models,book,delta,incidents}
}
function judge(root,cache,key){
 const {lock,spec}=fixed()
 const path=forecast(root,key)
 const p=unseal(path)
 assert.equal(p.key,key)
 assert.equal(p.lock,lock)
 assert.deepEqual(p.cuts,spec.cuts)
 const prior=previous(root,key,p)
 const {truth,tags}=targets(root,p,path)
 const buf=file(join(cache,p.traceName))
 assert.equal(sha(buf),p.trace)
 const arr=new Float64Array(buf.buffer,buf.byteOffset,buf.byteLength/8)
 const z=assess(p,tags,arr)
 seal(join(root,'judge-'+key+'.json'),{lock,key,prior,truth,forecast:hash(path),...z})
}
if(import.meta.main){
 const [root,cache,...sets]=process.argv.slice(2)
 assert(sets.every(t=>panels.includes(t)))
 for(const key of sets)judge(root,cache,key)
}
