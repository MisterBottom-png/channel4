/** Freeze one verified wire before a single independent opening.
 * Include the prediction and scoring sources, plus both full detector
 * byte counts. Never accept a near-miss based on display rounding. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from '../inputs.mjs'
import {players} from './replay.ts'
import {attach} from './duet.ts'
const path=name=>fileURLToPath(new URL(name,import.meta.url))
const controls='../percussion/DECISION.json'
const expected='05c68bf63434d8c7aa80e92fb1675a4d7467bc000b6ec286e4fe3772e3aa6247'
const route='NOMINATION.json'
const active=()=>sha(file(path(route)))
const sources=[
 'nomination.mjs','PROTOCOL.md','forecast.mjs','judge.mjs','veto.mjs','replicas.mjs','evidence.mjs','contacts.json',
 'replay.ts','confirm.mjs','duet.ts','binary.ts','context.ts','evidence.ts','patch.ts','residual.ts','temporal.ts',
 'model.ts','horizon.ts','coupling.mjs','price.ts','price.mjs','../quiet/PROTOCOL.md',
 ...['collisions.mjs','sources.json','sample.mjs','measures.mjs','fields.ts','response.ts'].map(k=>'../quiet/'+k),
 ...['attacks.mjs','forecast.mjs','DECISION.json','mixes.mjs','density.mjs','generated.mjs','nuisances.mjs'].map(k=>'../percussion/'+k),
 '../controls.mjs','../inputs.mjs','../metrics.mjs','../../../../engine/hits.json','../../../../src/math.ts',
 ...['transients','hit-model','hit-response','hit-shape','integrity','pass','spatial','tiles','input'].map(n=>'../../../../src/music/'+n+'.ts')]

export function snapshot(){
 const primary=Object.fromEntries(sources.map(k=>[k,sha(file(path(k)))]))
 assert.equal(primary[controls],expected)
 return primary
}
export function ready(spec){
 const prior=unseal(path(controls))
 assert.equal(sha(file(path(controls))),expected)
 const reference=prior.methods[prior.primary]
 assert.equal(reference.head.bytes,4168)
 const {candidate,bytes,binary}=spec
 const text=JSON.stringify(candidate)+'\n'
 assert.equal(bytes,Buffer.byteLength(text))
 assert.equal(spec.payload,sha(text))
 assert.equal(attach(candidate).bytes,binary)
 assert.ok(bytes<=10000&&binary<=10000&&binary>0)
 const data={candidate,reference}
 return {data,runners:players(data)}
}
export function held(){
 const spec=unseal(path(route))
 assert.equal(spec.purpose,'one-shot-transfer')
 assert.deepEqual(spec.sources,snapshot())
 return {spec,lock:active(),...ready(spec)}
}
const sum=a=>a.reduce((s,n)=>s+n,0)
const pooled=counts=>{
 const [y,det,t,strict,empty]=Array.from({length:5},(_,k)=>sum(counts.map(a=>a[k])))
 return {f:2*t/Math.max(1,y+det),p:t/Math.max(1,det),r:t/Math.max(1,y),
         y,det,t,extra:det-t,empty,strict}
}
export function gates(sets){
 const key=id=>pooled(sets[id].counts)
 const familyMean=id=>sum(sets[id].counts.map(c=>pooled([c]).f))/3
 const kit=key('select'),dense=key('density-check'),mix=key('stress-dev')
 const snare=pooled([sets.select.counts[1]])
 const n=sets['stress-dev'].ghost[0]
 const original=familyMean('first-validation'),broad=familyMean('broad-validation')
 const safety={
   first:original>=.93,broad:broad>=.9,kit:kit.f>=.85,snareP:snare.p>=.7938,snareR:snare.r>=.75,
   dense: dense.f>=.6573,denseR:dense.r>=.40,denseFP:dense.extra<=122,
   ghost:n>=69,drumless:mix.empty<=36,additional:mix.extra-mix.empty<=173,
   early:key('first-validation').empty<=1&&key('broad-validation').empty===0,
   instruments:kit.empty<=20&&dense.empty<=44,
   negatives:key('noise-validation').empty<=3&&key('strings-dev').empty<=124
 }
 return {original,broad,kit,snare,dense,mix,ghost:n,safety,pass:Object.values(safety).every(Boolean)}
}
export function decide(root,run,key){
 const source=join(root,run+'.json')
 const verified=join(root,run+'-verified.json')
 const v=unseal(verified),all=unseal(source),choice=all.choices[key]
 assert.equal(v.source,sha(file(source)))
 assert.equal(v.observed,sha(file(join(root,run+'-predictions.json'))))
 assert.equal(v.results[key].scores,394302)
 assert.equal(v.results[key].flips,0)
 assert(v.results[key].max<2e-6)
 for(const [k,d] of Object.entries(v.code))assert.equal(d,sha(file(path(k))),k)
 const dev=join(root,choice.experiment+'.json'),rows=unseal(dev)
 assert.equal(choice.policy,sha(file(dev)))
 const predictions=join(root,choice.experiment+'-observed.json')
 const o=unseal(predictions)
 assert.equal(rows.prediction,sha(file(predictions)))
 assert.equal(choice.bytes,rows.estimate)
 const net=o.models.names.map(k=>join(root,k+'-'+o.models.quant+'.json'))
 const fits=net.map(p=>unseal(p))
 if(o.models.expert){
    const path=join(root,o.models.expert+'.json')
    const expert=unseal(path)
    assert.equal(o.models.digest,sha(file(path)))
    assert.deepEqual(expert.origin.sources,o.models.sources)
 }
 if(o.models.pitch){
    const path=join(root,o.models.pitch+'-pitch.json')
    const guard=unseal(path)
    assert.equal(o.models.guard,sha(file(path)))
    assert.equal(guard.raw.length,104)
 }
 assert.deepEqual(net.map(k=>sha(file(k))),o.models.sources)
 assert.deepEqual(choice.fit,o.models.sources)
 for(const m of fits){
    const src=join(root,m.main+'-model.json')
    unseal(src)
    assert.equal(m.origin,sha(file(src)))
 }
 assert.deepEqual(choice.table,rows.results[choice.index])
 const sets=v.results[key].sets
 assert.equal(Object.keys(sets).length,10)
 for(const [k,row] of Object.entries(sets)){
    assert.equal(rows.targets[k],row.target)
    assert.deepEqual(choice.table.sets[k].counts,row.counts)
 }
 const audit=gates(sets)
 assert.equal(audit.ghost,choice.table.ghost)
 assert.equal(audit.mix.empty,choice.table.empty)
 assert.equal(audit.mix.extra-audit.mix.empty,choice.table.extra)
 assert.equal(audit.dense.f,choice.table.dense)
 assert.equal(audit.dense.extra,choice.table.excess)
 assert.equal(audit.pass,true)
 assert.equal(choice.index,'gate')
 const spec={purpose:'one-shot-transfer',key,candidate:choice.wire,bytes:choice.bytes,binary:choice.binary,
   payload:choice.digest,source:choice.experiment,audit,
   measured:{training:fits.map(m=>m.origin),compression:o.models.sources,evaluation:sha(file(dev)),
      verification:sha(file(verified)),predictions:v.observed,wire:v.source,sets,scores:v.results[key].scores,
      developmentForecast:rows.prediction,methods:o.models.names,blend:o.models.blend,extra:o.models.digest??null,guard:o.models.guard??null},
   sources:snapshot()}
 ready(spec)
 return spec
}
if(import.meta.main){
 const [root,run,key,...args]=process.argv.slice(2)
 assert(args.length===1&&['--inspect','--lock-once'].includes(args[0]))
 const v=decide(root,run,key)
 if(args[0]==='--lock-once'){
    seal(path(route),v)
    console.log('locked',active())
 }
 console.log(key,v.payload,v.binary,v.bytes,v.audit.pass)
}
