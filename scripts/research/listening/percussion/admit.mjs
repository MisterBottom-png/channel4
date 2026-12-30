/** Promotion check only. No fallback to a different candidate, no
 * threshold pass and no training based on any of these results. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from '../inputs.mjs'
const [root,dev,blind,known,performance,out]=process.argv.slice(2)
const decision=file(new URL('./DECISION.json',import.meta.url))
const registry=sha(decision),primary=JSON.parse(decision).primary
const digests={}
function take(filename){
    const path=join(root,filename+'.json')
    const f=unseal(path)
    digests[filename]=sha(file(path))
    assert.equal(f.registry??f.lock,registry)
    return f
}
const tuning=take(dev).scores
const transfer=take(blind).scores
const diagnostic=take(known).scores
const absent=take(performance).results
assert.equal(absent.all.n,75)
const before=diagnostic.old.all.body,after=diagnostic[primary].all.body
assert.equal(before.trials,540)
assert.equal(before.missing.trials,233)
assert.equal(before.missing.count,74)
assert.equal(diagnostic.initial.all.body.missing.count,275)
const body=(t,k=primary)=>t.ranked[k].all.body
const withheld=body(transfer.hidden),prior=body(transfer.hidden,'old')
assert.equal(prior.trials,1080)
assert.equal(prior.missing.trials,432)
const ready=[]
function check(name,x,op,threshold){
  assert.ok(Number.isFinite(x)&&Number.isFinite(threshold))
  const pass=op==='>'?x>threshold:op==='>='?x>=threshold:x<=threshold
  console.log(pass?'PASS':'FAIL',name,x,op,threshold)
  ready.push({name,x,op,threshold,pass})
}
check('original development macro F1',body(tuning['first-validation']).macro,'>=',.93)
check('broader development macro F1',body(tuning['broad-validation']).macro,'>=',.90)
check('pitched validation false alarms/min',body(tuning['noise-validation']).missing.rate,'<=',5)
check('kit validation false alarms/min',body(tuning.select).missing.rate,'<=',5)
check('familiar diagnostic pooled F1',after.total.f1,'>',.50)
check('familiar drumless false calls',after.missing.count,'<=',74)
check('blind pooled F1',withheld.total.f1,'>',.50)
check('blind improvement',withheld.total.f1,'>',prior.total.f1)
check('blind drumless false alarms/min',withheld.missing.rate,'<=',prior.missing.rate)
for(const name of ['net','all']){
  const costs=absent[name].costs
  check((name==='net'?'acoustic piano':'piano and strings')+' false alarms/min',costs[primary].rate,'<=',costs.old.rate)
}
seal(out,{registry,primary,digests,ready,qualified:ready.every(t=>t.pass),script:sha(file(new URL(import.meta.url)))})
