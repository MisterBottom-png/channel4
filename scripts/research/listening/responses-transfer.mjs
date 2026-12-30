/** Blinded controls, unmodified conversion from transfer-input. Check the
 * actual PCM and earlier two attack counts again before processing. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {deserialize} from 'node:v8'
import {strict as assert} from 'node:assert'
import {run} from '../../../src/music/pass.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
import {transientInputs,classify} from '../../../src/music/transients.ts'
import {transientHead} from '../../../src/music/hit-model.ts'
import {seal,sha,unseal} from './inputs.mjs'
import {kinds} from './bursts.mjs'
const [library,prev,basePath,modelPath,lockPath,dest]=process.argv.slice(2)
const lock=unseal(lockPath)
assert.equal(sha(file(modelPath)),lock.code.model)
assert.equal(sha(file(basePath)),lock.code.prior)
assert.equal(lock.choice,'both28i8')
const base=JSON.parse(file(basePath))
const old=transientHead(new Float16Array(new Uint8Array(Buffer.from(base.data,'base64')).buffer),base.width)
const m=JSON.parse(file(modelPath)).models.both28
const fn=transientHead(m.weights.map(k=>m.scale8*Math.round(k/m.scale8)),m.width)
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
    const attacks=transientInputs(pcm,12000,air)
    const seconds=pcm.length/12000
    const at=()=>performance.now()
    const time=at(),control=classify(attacks,seconds),start=at()
    const legacy=classify(attacks,seconds,old,lock.cuts.old),next=at()
    const proposed=classify(attacks,seconds,fn,lock.cuts[lock.choice]),end=at()
    const count=x=>kinds.map(k=>x.filter(e=>e.kind===k).length)
    const total=[control,legacy,proposed].map(count)
    assert.deepEqual(deserialize(src).reports,total.slice(0,2))
    rows.push({mode,i,seconds,ms:[start-time,next-start,end-next],total})
    if(i%5===0)console.log(mode,i)
 }
}
seal(dest,{sources,rows,lock:sha(file(lockPath)),code:sha(file(new URL(import.meta.url)))})
