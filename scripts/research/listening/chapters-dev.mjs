/** Iteration only. The full scorer regenerates and hashes every observation.
 * Here use the same event geometry without regenerating the entire carrier. */
import {unseal} from './inputs.mjs'
import {roster,generate} from './dialogue.mjs'
import {pair,pool,report} from './metrics.mjs'
import {strict as assert} from 'node:assert'
const doc=unseal(process.argv[2])
const {fold,n,forecasts}=doc
assert.equal(fold,'dev')
const signals=roster(fold,n).map(({kind,seed})=>({kind,...generate(seed,kind,100)}))
for(const key of Object.keys(forecasts[0].sets)){
 const score=w=>report(pool(signals.map(({targets},i)=>pair(targets,forecasts[i].sets[key],w))))
 const a=score(.5),b=score(3)
 console.log(key,a.hits,a.detected,a.reference,a.f1.toFixed(5),b.f1.toFixed(5))
}
