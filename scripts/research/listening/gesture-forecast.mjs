/** Blinded postprocessing-only trial. The observations and raw predictions
 * enter by digest. No reference or scene metadata is passed to the game. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {seal,sha,unseal} from './inputs.mjs'
import {run} from '../../../src/music/pass.ts'
import {partSteps,tables,instruments} from '../../../src/music/parts.ts'
import {conduct} from '../../../src/music/performance.ts'
import {MIX,READOUT} from '../../../src/music/timbre.ts'
import {COLOR} from '../../../src/music/color.ts'
const [path,dest,...series]=process.argv.slice(2)
const p=join(path,'input.json')
const {data,motion,frames:n,hz,count}=unseal(p)
assert.equal(hz,25)
assert.equal(n%2,0)
const input=new Int8Array(file(join(path,'input.bin')))
const ctx=new Float32Array(new Uint8Array(file(join(path,'context.bin'))).buffer)
assert.equal(sha(input),data.sha)
assert.equal(sha(ctx),motion.sha)
assert.equal(ctx.length,count*n*13)
assert.equal(input.length,count*n*COLOR)
assert.equal(MIX,24)
const duration=n/hz
const options={},forecasts={}
const windows=[{start:0,end:duration},{start:0,end:duration/2},{start:duration/2,end:duration}]
for(const pair of series){
 const [id,model,policy]=pair.split(':')
 const values=new Uint8Array(file(model+'.bin')),raw=unseal(model+'.json')
 const setup=unseal(policy)
 assert.equal(setup.mode,'dev')
 assert.equal(setup.meta[0].checkpoint,raw.checkpoint)
 assert.equal(setup.meta[0].weights,raw.weights??null)
 assert.equal(raw.input,sha(file(p)))
 assert.equal(raw.output,sha(values))
 const probabilities=tables(setup.calibration)
 options[id]={predicted:sha(file(model+'.json')),policy:sha(file(policy)),thresholds:probabilities.map(q=>q.op)}
 const rows=forecasts[id]=[]
 const start=performance.now()
 for(let i=0;i<count;i++){
   const take=(a,b=a+1)=>ctx.subarray((13*i+a)*n,(13*i+b)*n)
   const energy=take(4,8)
   const l={tonal:take(8),leadActivity:{sustain:take(9)},bassActivity:{sustain:take(10)},lead:{direction:take(11)}}
   const observed={inputs:input.subarray(i*n*COLOR,(i+1)*n*COLOR),policy:probabilities,
     values:values.subarray(i*n*READOUT,(i+1)*n*READOUT)}
   const coded=run(partSteps(n,[],take(0,4),duration,observed,Int8Array.from(take(12))))
   const enacted=run(conduct(coded,l,windows,energy,duration))
   const binary=name=>Buffer.concat(coded.lanes.slice(0,6).map(v=>Buffer.from(v[name]))).toString('base64')
   const names=Int8Array.from(enacted.phrases,h=>instruments.indexOf(h.leader))
   rows.push({entries:coded.entries.map(e=>[instruments.indexOf(e.instrument),e.start,e.peak,e.end,e.confirmed]),
     presence:binary('confidence'),hold:binary('sustain'),strong:binary('prominence'),point:binary('onset'),
     leaders:Array.from(names),handovers:enacted.handovers.map(h=>[instruments.indexOf(h.from),instruments.indexOf(h.to),h.time,h.strength]),
     sequence:Array.from(enacted.order)})
 }
 const ms=performance.now()-start
 console.log(id,rows.length,Math.round(ms))
 options[id].ms=ms
}
const files=['scripts/research/listening/gesture-forecast.mjs','src/music/parts.ts','src/music/performance.ts','src/music/curves.ts']
seal(dest,{input:sha(file(p)),frames:n,hz,options,code:Object.fromEntries(files.map(x=>[x,sha(file(x))])),forecasts})
