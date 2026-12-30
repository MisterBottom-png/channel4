/** Measure detector specificity on known piano and string performance
 * diagnostics. Verify the source, paired 12 kHz stream and earlier counts.
 * No assumed instrument-by-note timing on these recordings. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {run} from '../../../../src/music/pass.ts'
import {positionedInput} from '../../../../src/music/spatial.ts'
import {shapeInputs} from '../../../../src/music/hit-shape.ts'
import {seal,sha,unseal} from '../inputs.mjs'
import {kinds} from '../bursts.mjs'
import {prepare} from './head.mjs'
const [library,root,lockPath,dest]=process.argv.slice(2)
const {predictorsList,spec,hash}=prepare(root,lockPath,{hold:true})
const prev=join(root,'..','transferB')
const prior=unseal(join(root,'..','broad-transfer.json'))
const rows=[],sources={}
function read(path){
 if(path.endsWith('.wav')){
   // These local diagnostic transfers are mono 44.1 kHz PCM. Resample
   // locally, retaining the zero of the original audio, never the first note.
   let audio
   try{audio=execFileSync('ffmpeg',['-nostdin','-v','error','-i',path,'-ar','48000','-ac','1','-f','f32le','pipe:1'],
      {maxBuffer:768*1024*1024})}catch(e){throw Error('Local conversion failed '+e.code)}
   const a=new Float32Array(audio.buffer,audio.byteOffset,audio.byteLength/4)
   return {a,b:a,raw:sha(file(path))}
 }
 const buf=file(path)
 const x=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
 const a=new Float32Array(x.length/2),b=a.slice()
 for(let i=0;i<a.length;i++){a[i]=x[i*2];b[i]=x[i*2+1]}
 return {a,b,raw:sha(buf)}
}

for(const mode of ['net','quartet','schubert']){
 const dir=prev+'-'+mode
 const path=join(dir,'index.json')
 const input=unseal(path)
 sources[mode]=sha(file(path))
 const ext=mode==='net'?'.f32':'.wav'
 const root=join(library,mode,mode==='net'?'pcm':'waves')
 for(const [i,t] of input.rows.entries()){
    const src=file(join(dir,t.id+'.obs'))
    const {a,b,raw}=read(join(root,t.id+ext))
    assert.equal(raw,t.raw)
    assert.equal(sha(src),t.bytes)
    const {pcm,air}=run(positionedInput(a,b))
    assert.equal(sha(pcm),t.pcm)

    const start=performance.now()
    const attacks=shapeInputs(pcm,12000,air)
    const seconds=pcm.length/12000
    const front=performance.now()-start
    const total={},ms={}
    for(const {id,infer} of predictorsList){
       const t0=performance.now()
       const out=infer(attacks,seconds)
       ms[id]=performance.now()-t0
       total[id]=kinds.map(k=>out.filter(e=>e.kind===k).length)
    }
    assert.deepEqual(deserialize(src).reports,[total.signal,total.old])
    assert.deepEqual(prior.rows[rows.length].total,[total.signal,total.old,total.initial])
    assert.equal(prior.rows[rows.length].seconds,seconds)
    rows.push({mode,i,seconds,ms,total,front,n:attacks.length})
    if(i%5===0)console.log(mode,i)
 }
}
assert.deepEqual(sources,prior.sources)
assert.equal(rows.length,75)
const results={}
const count=(row,key)=>row.total[key].reduce((x,y)=>x+y,0)
for(const name of ['net','quartet','schubert','all']){
    const group=rows.filter(t=>name==='all'||t.mode===name)
    const sum=f=>group.reduce((a,t)=>a+f(t),0)
    const seconds=sum(t=>t.seconds)
    const costs={}
    for(const {id} of predictorsList){
       const by=[0,1,2].map(k=>sum(r=>r.total[id][k]))
       const n=sum(r=>count(r,id))
       const paired=[-1,0,1].map(s=>sum(r=>+(Math.sign(count(r,id)-count(r,'old'))===s)))
       costs[id]={by,n,rate:n*60/seconds,paired}
    }
    results[name]={seconds,n:group.length,costs}
    console.log(name,group.length,seconds.toFixed(2),...['old','initial','twice28i8',spec.primary].map(k=>costs[k].rate.toFixed(2)))
}
seal(dest,{sources,rows,lock:hash,prior:sha(file(join(root,'..','broad-transfer.json'))),code:sha(file(new URL(import.meta.url))),results})
