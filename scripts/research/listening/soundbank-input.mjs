/** Blind, fixed-shape observations. stdin consists of indivisible lab
 * trials. Retain neither their PCM nor their individual source spectra. */
import {mkdirSync,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {run} from '../../../src/music/pass.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
import {harmonicField} from '../../../src/music/field.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {features} from '../../../src/music/features.ts'
import {streamSteps} from '../../../src/music/streams.ts'
import {COLOR,colorSteps} from '../../../src/music/color.ts'
import {localHits} from '../../../src/music/hits.ts'
import {transientInputs,classify} from '../../../src/music/transients.ts'
import {seal,sha} from './inputs.mjs'
const [dest,amount]=process.argv.slice(2)
const frames=76,count=Number(amount)
const raw=new Int8Array(count*frames*COLOR),rows=[]
const sample=Buffer.alloc(frames*1920*4)
let pos=0
for await(const chunk of process.stdin){
 for(let q=0;q<chunk.length;){
   const n=Math.min(sample.length-pos,chunk.length-q)
   chunk.copy(sample,pos,q,q+n)
   q+=n;pos+=n
   if(pos!==sample.length)continue
   pos=0
   const x=new Float32Array(sample.buffer,sample.byteOffset,sample.byteLength/4)
   const {pcm,air}=run(positionedInput(x,x))
   const field=harmonicField(frames,12000,air.pan,true),bank=peakBank(frames,12000,2048,field.observe)
   const f=features(pcm,12000,bank),p=bank.finish(),lines=run(streamSteps(field.data,p.tone))
   raw.set(run(colorSteps(field.data,p,lines)),rows.length*frames*COLOR)
   const hits=transientInputs(pcm,12000,air)
   rows.push({pcm:sha(sample),dsp:classify(hits,f.duration),hits:localHits(hits,f.duration)})
 }
}
if(rows.length!==count||pos)throw Error('Incomplete trials')
mkdirSync(dest,{recursive:true})
save(join(dest,'input.bin'),raw,{mode:0o600,flag:'wx'})
seal(join(dest,'input.json'),{count,rows,features:COLOR,frames,data:{name:'input',bytes:raw.byteLength,sha:sha(raw)}})
console.log(count,'independent held-out bank trials observed')
