/** Freeze a single independent decision before any of the four vetoes. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from '../inputs.mjs'
import {players} from './replay.ts'
import {attachFair} from './fair.ts'

const path=name=>fileURLToPath(new URL(name,import.meta.url))
export const controls='../percussion/DECISION.json'
const expected='05c68bf63434d8c7aa80e92fb1675a4d7467bc000b6ec286e4fe3772e3aa6247'
export const route='NOMINATION.json'
const active=()=>sha(file(path(route)))
const sources=['nomination.mjs','PROTOCOL.md','forecast.mjs','judge.mjs','veto.mjs','collisions.mjs','sample.mjs',
 'fields.ts','response.ts','fair.ts','replay.ts','confirm.mjs','measures.mjs','../metrics.mjs','../percussion/attacks.mjs','../percussion/forecast.mjs',
 '../percussion/DECISION.json','../percussion/mixes.mjs','../percussion/density.mjs','../percussion/generated.mjs',
 '../percussion/nuisances.mjs','../inputs.mjs','../../../../engine/hits.json',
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
 assert.equal(bytes,Buffer.byteLength(JSON.stringify(candidate))+1)
 assert.equal(attachFair(candidate).bytes,binary)
 assert.ok(bytes<=10000&&binary<=10000)
 const data={candidate,reference}
 return {data,runners:players(data)}
}
export function held(){
 const spec=unseal(path(route))
 assert.equal(spec.purpose,'one-shot-transfer')
 assert.deepEqual(spec.sources,snapshot())
 return {spec,lock:active(),...ready(spec)}
}
export function decide(root,run,key){
 const source=join(root,run+'.json')
 const verified=join(root,run+'-verified.json')
 const v=unseal(verified),all=unseal(source),choice=all.choices[key]
 assert.equal(v.source,sha(file(source)))
 if(choice.wire.data.startsWith('U0RRNQ')){
    assert.equal(v.script,sha(file(path('confirm.mjs'))))
    assert.equal(all.sources['fair.ts'],sha(file(path('fair.ts'))))
 }
 assert.equal(v.observed,sha(file(join(root,run+'-predictions.json'))))
 assert(v.audit[key].max<1e-7&&v.audit[key].logits===270291)
 const [panel,name]=choice.ref.split('/')
 const dev=join(root,panel+'.json'),rows=unseal(dev)
 const policy=rows.models[name]
 assert.equal(policy.extra,true)
 assert.equal(policy.ok,true)
 assert.equal(policy.sha,choice.wire.digest)
 assert.equal(policy.json,choice.m)
 assert.equal(policy.bytes,choice.n)
 assert.deepEqual(policy.sets,choice.sets)
 assert.deepEqual(rows.inputs,all.inputs)
 const model=join(root,key.split('-')[0]+'-net.json')
 assert.equal(sha(file(model)),policy.source)
 const report=Object.fromEntries(Object.entries(choice.sets).map(([k,t])=>[k,t.counts]))
 assert.deepEqual(v.audit[key].sets,report)
 const spec={purpose:'one-shot-transfer',key,candidate:choice.wire,bytes:choice.m,binary:choice.n,source:choice.ref,
    measured:{training:policy.source,evaluation:sha(file(dev)),verification:sha(file(verified)),
       predictions:v.observed,wire:v.source,datasets:rows.inputs,sets:report,logits:v.audit[key].logits},
    sources:snapshot()}
 ready(spec)
 return spec
}
if(import.meta.main){
 const [root,run,key,...args]=process.argv.slice(2)
 assert.deepEqual(args,['--lock-once'])
 const v=decide(root,run,key)
 seal(path(route),v)
 console.log(key,active(),v.candidate.digest,v.binary,v.bytes)
}
