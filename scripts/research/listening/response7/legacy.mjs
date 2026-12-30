/** Score the 12 original panels. The fast validation route is permitted
 * only after full PCM replay. Check each regenerated clip, the entire
 * probability table and each shifted output against the locked T6. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,unseal} from '../inputs.mjs'
import {collectInput} from '../../../../src/music/tiles.ts'
import {pack} from '../percussion/forecast.mjs'
import {development,paths} from '../triple/feed.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {criteria,perturb,terse} from '../triple/validation6.mjs'
import {measures} from '../triple/effect.mjs'
import {kinds,t6,fingerprint,revise} from './signal.mjs'
import {reference,cuts,originals,cases} from './development.mjs'
import {methods,check,putData,readData,evaluate} from './screen.mjs'
import {matches,movement,totals} from './matches.mjs'
const digest=()=>check(['legacy.mjs','development.mjs'])
function read(p,expected,Type){
   const b=file(p)
   assert.equal(sha(b),expected)
   return new Type(b.buffer,b.byteOffset,b.byteLength/Type.BYTES_PER_ELEMENT)
}
export function* replay(root,cache,key,expected){
 if(!cache||cache==='-'){yield* cases(root,key,expected);return}
 const {path,raw}=paths(root,cache,key)
 const meta=unseal(path+'.json')
 assert.equal(meta.fold,'validation')
 assert.equal(expected.source,sha(file(path+'.json')))
 const rawFields=read(raw,meta.digest,Float32Array)
 const table=read(join(cache,'resultFinal-allOverlaps-'+key+'.tsobs'),expected.scores,Float64Array)
 assert.equal(rawFields.length,meta.count*362)
 assert.equal(table.length,meta.count*3)
 const width=362
 let j=0
 for(const {x,seed} of originals(root,key,meta)){
    const row=meta.rows[j],ref=expected.rows[j]
    assert.equal(seed,row.seed)
    assert.equal(sha(x),row.digest)
    const inputs=Array.from({length:row.n},(_,i)=>{
       const start=width*(row.offset+i)
       return {frame:rawFields[start],values:rawFields.subarray(start+1,start+width)}
    })
    const frames=Int32Array.from(inputs,a=>a.frame)
    const scores=table.subarray(row.offset*3,(row.offset+row.n)*3)
    const accepted=new Uint8Array(scores.length)
    const {pcm}=collectInput(x)
    const signal={pcm,left:x,right:x,frames,scores,cuts:[...t6.cuts],accepted}
    const a={signal,inputs,duration:row.duration}
    const hits=revise(a,[])
    for(const [m,c] of cuts.entries()){
       assert.deepEqual(pack(m===1?hits:revise(a,[],c)),ref.events[m])
    }
    const position=new Map(Array.from(frames,(v,i)=>[v,i]))
    for(const t of hits){
       const i=position.get(Math.round(t.peak*200))
       assert(i!==undefined && frames[i]/200===t.peak)
       accepted[i*3+kinds.indexOf(t.kind)]=1
    }
    yield {...a,hits}
    j++
 }
 assert.equal(j,meta.rows.length)
}
export function testLegacy(root,cache,out,subset=development){
 const before=digest(),proof=unseal(join(out,'base-dev.json'))
 const {events}=reference(root)
 assert.equal(proof.fingerprint,fingerprint)
 assert.equal(proof.rows.length,12)
 for(const key of subset){
    assert(development.includes(key))
    const ref=events.sets[key]
    assert.equal(proof.rows.find(t=>t.panel===key).scoreHash,ref.scores)
    const begin=performance.now(),usage=process.cpuUsage()
    const cost={},edits=[],unique=[]
    let i=0
    for(const a of replay(root,cache,key,ref)){
        const v=evaluate(a,cost)
        const record={}
        for(const [name,list] of Object.entries(v))if(list.length){
           const calls=cuts.map(c=>pack(revise(a,list,c)))
           record[name]={list,calls}
        }
        if(Object.keys(record).length)edits.push({i,record})
        unique.push(sha(a.signal.scores));i++
    }
    assert.equal(i,ref.rows.length)
    const cpu=process.cpuUsage(usage)
    const ms=performance.now()-begin
    assert.deepEqual(digest(),before)
    putData(join(out,'legacy-'+key+'.json.gz'),{fingerprint,code:before,key,clips:i,check:sha(JSON.stringify(unique)),
       cost,edits,ms,cpu:(cpu.user+cpu.system)/1e3})
    console.log(key,i,'candidate differences',edits.length,'time',Math.round(ms))
 }
}
export function comparePanels(ref,all,tags,tol){
 const changes=[]
 for(const [i,t] of tags.entries()){
    if(ref[i]===all[i])continue
    const a=matches(t.truth,ref[i],tol),b=matches(t.truth,all[i],tol)
    const delta=a.map((r,j)=>movement(r,b[j],tol))
    if(delta.some(q=>q.gain||q.lost||q.introduced||q.removed||q.moved))changes.push({i,delta})
 }
 return changes
}
export function scoreLegacy(root,out,files=development.map(key=>join(out,'legacy-'+key+'.json.gz'))){
 const {old,events}=reference(root)
 const code=digest()
 const variants=Object.fromEntries(methods.map(name=>[name,{sets:{},diff:{},shift:cuts.map(()=>({}))}]))
 const cost={}
 const base=Object.fromEntries(development.map(key=>[key,terse(old.sets[key])]))
 for(const filename of files){
   const trial=readData(filename)
   const {key,edits}=trial
   assert.equal(trial.fingerprint,fingerprint)
   assert.deepEqual(trial.code,code)
   assert(development.includes(key)&&!cost[key])
   cost[key]={ms:trial.ms,cpu:trial.cpu,cost:trial.cost}
   const r=events.sets[key]
   const {tags}=annotated(root,key,r)
   const byCut=cuts.map((_,j)=>r.rows.map(t=>t.events[j]))
   assert.equal(tags.length,trial.clips)
   const common=byCut.map(f=>measures(tags,f))
   assert.deepEqual(terse(common[1]),base[key])
   for(const [name,v] of Object.entries(variants)){
      const rows=edits.filter(t=>Object.hasOwn(t.record,name))
      const q=cuts.map((_,id)=>{
         const calls=byCut[id].slice()
         let n=0
         for(const t of rows){
            const alt=t.record[name].calls[id]
            if(JSON.stringify(alt)!==JSON.stringify(calls[t.i])){calls[t.i]=alt;n++}
         }
         const stats=n?measures(tags,calls):common[id]
         v.shift[id][key]=terse(stats)
         if(id===1){
            v.diff[key]=Object.fromEntries([.025,.05].map(d=>[d*1000,comparePanels(byCut[id],calls,tags,d)]))
         }
         return stats
      })
      const compact=({body,confusion,recalls,extra})=>({body:{total:body.total,per:body.per,missing:body.missing,seconds:body.seconds},bass:confusion.bass?.wrong[0]??0,recalls,triple:extra?.triple})
      v.sets[key]={counts:q[1].counts,ghost:q[1].ghost,info:{25:compact(q[1].details[25]),50:compact(q[1].details[50])}}
   }
 }
 assert.equal(Object.keys(cost).length,12)
 for(const [name,v] of Object.entries(variants)){
    const checks=perturb(v.shift,base)
    v.safe=checks.map(t=>({shift:t.shift,safe:t.pass27,tough:t.passStrict,bass:t.bass}))
    v.gates=criteria(v.shift[1],base)
    const edits=Object.values(v.diff).flatMap(r=>r[50])
    v.change=totals(...edits.flatMap(e=>e.delta))
    console.log(name,v.safe.filter(g=>g.safe).length,v.gates.pass?'pass':'fail',
       v.gates.q.ghost,v.gates.bass,v.change.gain??0,v.change.lost??0,v.change.introduced??0,v.change.removed??0)
 }
 return {fingerprint,code,variants,cost}
}
if(import.meta.main){
 const [mode,root,cache,out,...keys]=process.argv.slice(2)
 if(mode==='score')putData(join(out,'legacy-summary.json.gz'),scoreLegacy(root,out))
 else if(mode==='test')testLegacy(root,cache,out,keys.length?keys:development)
 else throw Error('Specify test or score')
}
