/** Freeze one exported decision for the transfer. Neither the files
 * below nor any transfer source is linked into the playable release.
 * The only object consumed by a game decoder would be candidate.json. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {unseal,seal,sha} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {draft} from './wire6.mjs'
import {load} from './correction.ts'
import {recover,damage} from './parity6.mjs'
import {development} from './feed.mjs'
const path=k=>fileURLToPath(new URL(k,import.meta.url))
const sums=items=>items.reduce((s,n)=>s+n,0)
const hash=p=>sha(file(p))
const selected='allOverlaps'
export const route='DECISION6.json',object='candidate.json'
export function snapshot(){
 const relevant=ls(path('.')).filter(k=>/\.(mjs|py|ts)$/.test(k))
 const files=[...relevant,'sources.json','PROTOCOL.md','FOLLOWUP.md','TRANSFER.md','PRESERVE.md','EVENTS.md','SCREEN.md',
    'student-experiment.md','margin-experiment.md',
    'bass-experiment.md','bag-experiment.md','cymbal-experiment.md','snare-experiment.md','../ghost/NOMINATION.json',
    '../soundbank.py','../timbre_eval.py','../percussion/nuisances.mjs','../bursts.mjs','../quiet/exchange.mjs']
 return Object.fromEntries([...new Set(files)].sort().map(k=>[k,hash(path(k))]))
}
export function ready(spec){
 const {spec:base,lock}=held()
 assert.equal(spec.lock,lock)
 assert.equal(spec.use,'one-shot-transfer')
 const source=file(path(object))
 assert.equal(source.length,spec.bytes)
 assert.equal(sha(source),spec.digest)
 const wire=JSON.parse(source)
 assert.deepEqual(source,Buffer.from(JSON.stringify(wire)+'\n'))
 const m=load(wire)
 assert.equal(m.bytes,spec.binary)
 const binary=Buffer.from(wire.data,'base64')
 assert.deepEqual(binary.subarray(0,base.binary),Buffer.from(base.candidate.data,'base64'))
 assert(spec.bytes<=10000)
 assert.deepEqual(m.cuts,spec.cuts)
 assert.equal(damage(wire),spec.bad)
 return {reference:base.candidate,wire}
}
export function fixed(root=null){
 const spec=unseal(path(route))
 const lock=hash(path(route))
 assert.deepEqual(spec.sources,snapshot())
 const data=ready(spec)
 if(root){
    const row={...spec.study,bytes:spec.bytes,binary:spec.binary,digest:spec.digest,wire:data.wire}
    data.audit=recover(root,row)
 }
 return {spec,data,lock}
}
function freeze(root,repeat,selection,tag,parity){
 const {lock}=held()
 const loadResult=key=>unseal(join(root,key+'.json'))
 const names=[selection,selection+'-wire',tag+'-analysis',tag+'-observed',tag+'-expected','prior-dev-results',parity]
 const checks=Object.fromEntries(names.map(k=>[k,hash(join(root,k+'.json'))]))
 const [search,exported,z,o,e,p,second]=names.map(loadResult)
 const w=exported.rows[selected]
 const q=z.models[selected]
 assert.equal(search.lock,lock)
 assert.deepEqual(search.chosen[selected],w.choice)
 assert.equal(exported.choice,checks[selection])
 assert.equal(z.selection,checks[selection+'-wire'])
 assert.equal(z.forecast,checks[tag+'-observed'])
 assert.equal(z.prior,checks['prior-dev-results'])
 assert.equal(o.expected,checks[tag+'-expected'])
 assert.equal(e.selection,z.selection)
 for(const x of [z,o,e,p,second])assert.equal(x.lock,lock)
 for(const stamps of [z.scripts,e.sources,o.codes])for(const [k,d] of Object.entries(stamps))assert.equal(hash(path(k)),d)
 assert.equal(w.digest,second.digest)
 assert.equal(w.digest,q.digest)
 assert.equal(w.digest,o.observed[selected].digest)
 assert.equal(second.key,selected)
 assert.equal(second.allClips,true)
 assert.equal(q.registered,27)
 assert.equal(q.flips,0)
 assert(q.error<2e-6&&q.audit.pass)
 assert.deepEqual(Object.keys(second.result),development)
 assert.equal(sums(Object.values(second.result).map(t=>t.probes)),q.checked)
 let narrow=true
 const previous=[]
 for(const k of development){
    const a=p.sets[k],b=q.sets[k]
    assert.equal(a.target,b.target)
    for(const delta of [25,50]){
       const z=a.details[delta],v=b.details[delta]
       for(const j of [0,1,2]){
          const row=u=>u.body.per[j],empty=u=>u.body.missing.byClass[j]
          const active=u=>row(u).extra-empty(u)
          const match=(u,name)=>u.recalls[name]?.matched[j]??0
          let yes=row(v).hits>=row(z).hits&&empty(v)<=empty(z)&&active(v)<=active(z)
          yes&&=match(v,'concurrent')>=match(z,'concurrent')&&match(v,'ghost')>=match(z,'ghost')
          if(z.extra){
             const now=v.extra.triple,was=z.extra.triple
             yes&&=now.matched[j]>=was.matched[j]&&now.clean[j]>=was.clean[j]&&now.hallucination[j]<=was.hallucination[j]
          }
          if(!yes)narrow=false
       }
    }
    for(const j of [0,1,2]){
       assert(a.counts[j][2]<=b.counts[j][2])
       const overlap=v=>v.details[50].recalls.concurrent?.matched[j]??0
       assert(overlap(a)<=overlap(b))
    }
    const a0=a.details[50].extra?.triple,b0=b.details[50].extra?.triple
    if(a0){
       previous.push(a0)
       for(const j of [0,1,2]){
          assert(b0.matched[j]>=a0.matched[j]&&b0.clean[j]>=a0.clean[j])
          assert(b0.hallucination[j]<=a0.hallucination[j])
       }
    }
 }
 assert(previous.length===2)
 const guard={}
 for(const k of ['complete','causal','same']){
    guard[k]=[sums(previous.map(r=>r[k])),q.pooled[k]]
    assert(guard[k][1]>=guard[k][0])
 }
 assert(narrow)
 assert.equal(search.combined,hash(path('simul6.py')))
 assert.equal(search.slots,hash(path('slots6.py')))
 assert.deepEqual(q.clocks.trial,w.choice.clock)
 assert.equal(q.clocks.trial.length,2)
 for(let i=0;i<2;i++){
    const v=q.clocks.trial[i]
    assert.equal(v.length,8)
    assert(v.every((n,j)=>n>=q.clocks.base[i][j]))
 }
 guard.clocks=q.clocks
 const {bytes,digest,binary,wire,...study}=w
 assert.deepEqual(draft(root,root,w.choice),w)
 assert.deepEqual(draft(root,repeat,w.choice),w)
 assert.equal(damage(wire),second.damageChecks)
 const payload=JSON.stringify(wire)+'\n'
 assert.equal(Buffer.byteLength(payload),bytes)
 assert.equal(sha(payload),digest)
 const spec={use:'one-shot-transfer',lock,selection,tag,selected,checks,study,digest,bytes,binary,cuts:load(wire).cuts,
    bad:second.damageChecks,refit:true,narrow,guard,goals:{minimum:Math.min(...q.pooled.matched),bass:q.audit.bass,
    quiet:q.audit.q.ghost,dense:q.audit.q.dense,stress:q.audit.q.mix,safety:q.registered,strict:q.strict},
    sources:snapshot()}
 save(path(object),payload,{flag:'wx'})
 ready(spec)
 seal(path(route),spec)
 const a=fixed(root)
 console.log(a.lock,a.spec.digest,bytes,binary)
}
if(import.meta.main)freeze(...process.argv.slice(2))
