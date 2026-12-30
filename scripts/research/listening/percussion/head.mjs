/** One shared inference implementation, no research models loaded by the game. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {sha,unseal} from '../inputs.mjs'
import {predictors} from '../nuisance-models.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {attachResponse} from '../../../../src/music/hit-response.ts'

export function prepare(root,path,{hold=false}={}){
 const hash=sha(file(path))
 const spec=unseal(path)
 if(hold){
   assert.equal(hash,sha(file(new URL('./DECISION.json',import.meta.url))))
   assert.ok(spec.primary&&spec.validation[spec.primary].development.passDev)
 }
 for(const [s,digest] of Object.entries(spec.frontend))assert.equal(sha(file('src/music/'+s)),digest)
 for(const [s,digest] of Object.entries(spec.script))assert.equal(sha(file(new URL('./'+s,import.meta.url))),digest)
 for(const [s,digest] of [['PROTOCOL.md',spec.protocol],['DEVELOPMENT.md',spec.rules],['banks.json',spec.bank]])assert.equal(sha(file(new URL('./'+s,import.meta.url))),digest)
 const legacy=fileURLToPath(new URL('../NOISE-CHOICE.json',import.meta.url))
 assert.equal(sha(file(legacy)),spec.legacy)
 const {methods,grid}=predictors(join(root,'..','noise-net.json'),join(root,'..','broad-net.json'),'engine/hits.json',unseal(legacy))
 const predictorsList=[]
 for(const [id,m] of Object.entries(spec.methods)){
    assert.ok(m.cuts.length===3&&m.cuts.every(t=>t>0&&t<1))
    if(m.baseline){
      assert.equal(m.baseline,id)
      assert.deepEqual(grid[id][0],m.cuts)
    }
    const predict=m.baseline?methods[m.baseline]:attachResponse(m)
    const infer=(x,d,observe)=>classify(x,d,observe?v=>{
       const y=predict(v)
       observe(y)
       return y
    }:predict,m.cuts)
    predictorsList.push({id,predict,infer,cuts:m.cuts})
 }
 return {hash,spec,predictorsList}
}
