import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {sha,unseal} from './inputs.mjs'
import {transientHead} from '../../../src/music/hit-model.ts'
import {acousticHits} from '../../../src/music/transients.ts'

export function predictors(main,prior,head,lock){
 const source={network:sha(file(main)),first:sha(file(prior)),head:sha(file(head))}
 if(lock)assert.deepEqual(source,lock.source)
 const raw=JSON.parse(file(head))
 const base=transientHead(new Float16Array(new Uint8Array(Buffer.from(raw.data,'base64')).buffer),raw.width)
 const methods={signal:acousticHits,old:base}
 const spec={signal:[.5,.4,.45],old:raw.thresholds}
 const {models}=JSON.parse(file(main))
 const previous=JSON.parse(file(prior)).models.both28
 const first=unseal('scripts/research/listening/DRUM-CHOICE.json')
 assert.equal(source.first,first.code.model)
 assert.equal(source.head,first.code.prior)
 const lite=m=>transientHead(m.weights.map(x=>m.scale8*Math.round(x/m.scale8)),m.width)
 methods.initial=lite(previous);spec.initial=first.cuts[first.choice]
 const cost={}
 for(const [key,m] of Object.entries(models)){
    const half=methods[key]=transientHead(new Float16Array(m.weights),m.width)
    methods[key+'i8']=lite(m)
    cost[key]=m.weights.length*2
    cost[key+'i8']=m.weights.length+8
    for(const w of [.25,.5,.75]){
      const id=key+'p'+(100*w)
      methods[id]=x=>{
         const a=base(x)
         return half(x).map((b,j)=>a[j]+w*(b-a[j]))
      }
    }
 }
 const grid={}
 for(const id of lock?Object.keys(lock.cuts):Object.keys(methods)){
    assert.equal(typeof methods[id],'function')
    grid[id]=lock?[lock.cuts[id]]:spec[id]?[spec[id]]:Array.from({length:17},(_,i)=>Array(3).fill((i+3)/20))
 }
 return {methods,grid,source,cost}
}
