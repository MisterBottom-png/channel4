/** Freeze each considered operating point without ground truth. */
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal} from './inputs.mjs'
import {predictors} from './nuisance-models.mjs'
import {classify} from '../../../src/music/transients.ts'
import {kinds} from './bursts.mjs'
const [main,prior,head,dest,lock,...inputs]=process.argv.slice(2)
const decision=lock==='-'?null:unseal(lock)
const split=decision?'reserve':'validation'
const {methods,grid,cost,source}=predictors(main,prior,head,decision)
const sets=[]
for(const src of inputs){
  const obs=unseal(src)
  assert.equal(obs.split,split)
  const rows=obs.rows.map(({seed,wide,digest,duration})=>{
    const candidates=wide.map(([frame,...v])=>({frame,values:Float32Array.from(v)}))
    const events={}
    for(const [key,cuts] of Object.entries(grid)){
      const head=methods[key]
      const scores=candidates.map(x=>head(x.values))
      events[key]=cuts.map(cut=>{
        let i=0
        return classify(candidates,duration,()=>scores[i++],cut).map(h=>Math.round(h.peak*200)*3+kinds.indexOf(h.kind))
      })
    }
    return {seed,digest,duration,events}
  })
  console.log(split,rows[0].seed,rows.length)
  sets.push({ref:sha(file(src)),rows})
}
seal(dest,{source,split,sets,grid,cost,lock:decision?sha(file(lock)):null,code:['nuisance-predict.mjs','nuisance-models.mjs'].map(k=>sha(file(new URL(k,import.meta.url))))})
