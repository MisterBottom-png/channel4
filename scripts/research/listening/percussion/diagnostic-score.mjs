/** The same typed matching and denominators as responses-bank-score.
 * This program has no access to the inference records until sealed. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {seal,sha,unseal} from '../inputs.mjs'
import {slices,line,paired} from './attacks.mjs'
const [root,plan,path,dest]=process.argv.slice(2)
const spec=unseal(plan),pred=unseal(path)
assert.equal(sha(file(new URL('./DECISION.json',import.meta.url))),pred.lock)
assert.equal(pred.lock,sha(file(plan)))
const src=join(root,'..','heldBank','labels.json')
const ref=unseal(src)
assert.equal(ref.source,pred.source)
assert.equal(ref.rows.length,pred.rows.length)
const family=['bass','guitar','piano','synth','strings','singing','speech','other']
const tags=ref.rows.map(r=>({
    mode:r.kind,duration:pred.seconds,
    actors:r.attacks.map(([k,time])=>k>=8?{kind:k-8,time}:{kind:3+k,time,family:family[k]}),
    truth:r.attacks.filter(([k])=>k>=8).map(([k,t])=>[k-8,t])
}))
const scores=slices(tags,pred.rows,Object.keys(spec.methods))
for(const [id,r] of Object.entries(scores))line('diagnostic',id,r)
const before=unseal(join(root,'..','broad-bank-score.json'))
for(const [id,key] of [['old','old'],['signal','signal'],['initial','both28i8']]){
    const {all:a,negative:b,strict:c}=before.result[key]
    const {all,negative,strict}=scores[id]
    for(const basis of ['hits','reference','detected','f1']){
       assert.equal(all.body.total[basis],a.identified[basis])
       assert.equal(negative.total[basis],b.identified[basis])
       assert.equal(strict.total[basis],c.identified[basis])
    }
}
assert.equal(scores.old.all.body.trials,540)
assert.equal(scores.initial.all.body.missing.trials,233)
assert.equal(scores.old.all.body.missing.count,74)
assert.equal(scores.initial.all.body.missing.count,275)
const delta=paired(scores[spec.primary].all.trial,scores.old.all.trial)
seal(dest,{lock:pred.lock,forecasts:sha(file(path)),script:sha(file(new URL(import.meta.url))),
     metrics:sha(file(new URL('./attacks.mjs',import.meta.url))),truth:sha(file(src)),scores,delta})
