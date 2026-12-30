/** Re-render only the 12 registered development panels with their frozen
 * audio and annotation checks. No access path to reserved recordings. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from '../inputs.mjs'
import {reader} from '../quiet/sample.mjs'
import {contrast} from '../quiet/counter.mjs'
import {equipment} from '../quiet/collisions.mjs'
import {coupling} from '../ghost/coupling.mjs'
import {mixtures} from '../triple/mixtures.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {development,paths} from '../triple/feed.mjs'
import {cuts3} from '../triple/confirm6.mjs'
import {fixed} from '../triple/lock6.mjs'
import {measures} from '../triple/effect.mjs'
import {criteria,perturb,terse} from '../triple/validation6.mjs'
import {pack} from '../percussion/forecast.mjs'
import {analyse,fingerprint,revise,t6} from './signal.mjs'
const {spec}=fixed()
export const cuts=cuts3(t6.cuts)
const nominal=1
export function reference(root){
 const get=name=>{
   const f=join(root,name+'.json')
   assert.equal(sha(file(f)),spec.checks[name])
   return unseal(f)
 }
 const events=get('resultFinal-observed').observed[spec.selected]
 const old=get('resultFinal-analysis').models[spec.selected]
 assert.equal(old.digest,fingerprint)
 assert.equal(events.digest,fingerprint)
 assert.deepEqual(events.cuts,cuts)
 return {events,old}
}
export function* originals(root,key,meta){
 assert(development.includes(key))
 const quiet=join(root,'..','quiet'),prior=join(root,'..','percussion'),ghost=join(root,'..','ghost')
 if(key==='add-dev'||key==='kit-dev')yield* mixtures(root,key).cases()
 else if(key==='wire-dev')yield* coupling(quiet,prior,ghost,key).cases()
 else if(key==='contrast-dev'){
   const bank=equipment(quiet,prior,'validation')
   for(let i=0;i<meta.rows.length/2;i++)yield* contrast(bank,168147+i,i)
 }else{
   const panel=reader(quiet,prior,key)
   assert.equal(panel.fold,'validation')
   for(let i=0;i<panel.length;i++)yield panel.get(i)
 }
}
export function* cases(root,key,expected){
 const meta=unseal(paths(root,'',key).path+'.json')
 assert.equal(meta.fold,'validation')
 let i=0
 const trace=new Float64Array(meta.count*3)
 for(const {x,seed} of originals(root,key,meta)){
    const row=meta.rows[i]
    assert.equal(seed,row.seed)
    assert.equal(sha(x),row.digest)
    const a=analyse(x)
    assert.equal(a.duration,row.duration)
    assert.equal(a.inputs.length,row.n)
    trace.set(a.signal.scores,row.offset*3)
    const events=cuts.map((c,m)=>pack(m===nominal?a.hits:revise(a,[],c)))
    assert.deepEqual(events,expected.rows[i].events)
    yield a
    i++
 }
 assert.equal(i,meta.rows.length)
 assert.equal(sha(trace),expected.scores)
}
export function check(root,out){
 const {old,events}=reference(root)
 const shifts=cuts.map(()=>({}))
 const rows=[]
 for(const key of development){
    const ref=events.sets[key]
    const {tags}=annotated(root,key,ref)
    const start=performance.now()
    const elapsed=process.cpuUsage()
    let count=0,n=0
    for(const a of cases(root,key,ref)){n+=a.inputs.length;count++}
    const cpu=process.cpuUsage(elapsed)
    const wall=performance.now()-start
    const reports=cuts.map((_,m)=>measures(tags,ref.rows.map(r=>r.events[m])))
    assert.deepEqual(terse(reports[nominal]),terse(old.sets[key]))
    assert.equal(count,tags.length)
    for(const [m,v] of reports.entries())shifts[m][key]=terse(v)
    const b=reports[nominal]
    const r={panel:key,clips:count,seconds:b.details[50].body.seconds,proposals:n,...terse(b),
       scoreHash:ref.scores,wall,cpu:(cpu.user+cpu.system)/1e3}
    rows.push(r)
    console.log(key,count,n,Math.round(wall),'ms')
 }
 const audit=criteria(shifts[1],shifts[1])
 const checks=perturb(shifts,shifts[1])
 assert.equal(checks.filter(c=>c.pass27).length,27)
 assert.equal(rows.reduce((n,r)=>n+r.clips,0),5032)
 assert.equal(rows.reduce((n,r)=>n+r.proposals*3,0),565821)
 assert.equal(audit.q.ghost,74)
 assert.equal(audit.bass,31)
 assert(audit.pass)
 seal(out,{fingerprint,bytes:spec.bytes,rows,checks,audit})
}
if(import.meta.main)check(...process.argv.slice(2))
