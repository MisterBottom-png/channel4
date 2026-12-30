/** Score any number of precommitted models on the same blind input,
 * then seal all predictions. The input folder cannot supply annotation,
 * family labels, score positions or course state to a model. */
import {join} from 'node:path'
import {readFileSync as file,mkdirSync,writeFileSync as save} from 'node:fs'
import {serialize,deserialize} from 'node:v8'
import {unseal,sha,seal} from './inputs.mjs'
import {forecasts} from './timbre-predict.mjs'
import {GLOBAL,COLOR} from '../../../src/music/color.ts'
import {tables} from '../../../src/music/parts.ts'
import {READOUT,MIX,SLOT} from '../../../src/music/timbre.ts'
import {strict as assert} from 'node:assert'
const [root,dest,...pairs]=process.argv.slice(2)
const {rows,mode}=unseal(join(root,'index.json'))
const meta={}
const programs=pairs.map(item=>{
 const [key,model,policy]=item.split(':')
 const {read,...backend}=forecasts(model)
 const calibration=unseal(policy)
 assert.equal(calibration.mode,'dev')
 assert.equal(calibration.meta[0].checkpoint,backend.checkpoint)
 assert.equal(calibration.meta[0].weights,backend.weights??null)
 const settings=tables(calibration.calibration)
 meta[key]={...backend,settings:sha(file(policy)),op:settings.map(s=>s.op),strict:settings.map(s=>s.high)}
 return {key,read,settings}
})
const results=[]
mkdirSync(dest,{mode:0o700})
for(const data of rows){
 const bytes=file(join(root,data.id+'.obs'))
 assert.equal(sha(bytes),data.bytes)
 const {input,slots}=deserialize(bytes)
 const output={},cost={}
 for(const {read,key,settings} of programs){
   const t=performance.now()
   const out=read(input)
   cost[key]=performance.now()-t
   assert.equal(out.length,data.frames*READOUT)
   // No audio, words, notes or positions are transferred beyond scratch.
   const act=output[key]=new Uint8Array(data.frames*15)
   for(let f=0;f<data.frames;f++){
     const a=f*READOUT,b=15*f
     if(!input.subarray(f*COLOR,f*COLOR+GLOBAL).some(Boolean))continue
     for(let k=0;k<7;k++)act[b+k]=settings[k].lookup[out[a+k]]
     for(let k=0;k<4;k++)if(slots[k][f]){
       act[b+7+k]=settings[13].lookup[out[a+MIX+k*SLOT+5]]
       act[b+11+k]=settings[16].lookup[out[a+MIX+k*SLOT+8]]
     }
   }
 }
 const blob=serialize(output)
 save(join(dest,data.id+'.out'),blob,{mode:0o600,flag:'wx'})
 results.push({...data,cost,prediction:sha(blob)})
 console.log(data.id,data.frames,Object.values(cost).map(x=>Math.round(x)))
}
seal(join(dest,'index.json'),{mode,settings:meta,input:sha(file(join(root,'index.json'))),rows:results,code:sha(file(new URL(import.meta.url)))})
