/** Run blinded waveform controls against a named production checkout. */
import {control,suite} from './controls.mjs'
import {moduleAt,seal,sha,netFiles} from './inputs.mjs'
import {readFileSync as file,existsSync,mkdirSync,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {deserialize,serialize} from 'node:v8'
const [root,split,out,neuralDir]=process.argv.slice(2)
const {prepare}=await moduleAt(root,'src/prepare.ts')
const {mono12k}=await moduleAt(root,'src/music/input.ts')
const {instantiate,merge,sliceAudio,frameCount,windows}=await moduleAt(root,'src/music/beat-model.ts')
const {rhythm}=await moduleAt(root,'src/analysis.ts')
const {Ride}=await moduleAt(root,'src/physics.ts')
const rows=[]
const key=sha(['src/music/beat-model.ts','src/music/mel.ts','engine/filter.bin','engine/small0-a.bin','engine/small0-b.bin','engine/beat.wasm'].map(s=>sha(file(join(root,s)))).join())
let predict
if(neuralDir)mkdirSync(neuralDir,{recursive:true})
function infer(x){
  const path=join(neuralDir,sha(sha(x)+key)+'.act')
  if(existsSync(path))return deserialize(file(path))
  predict??=instantiate(netFiles(root))
  const {length}=frameCount(x.length)
  const ev=merge(length,windows(length).map(i=>predict(sliceAudio(x,i))))
  save(path,serialize(ev),{flag:'wx'})
  return ev
}
for(const [seed,kind] of suite(split)){
  const {x}=control(seed,kind)
  const start=performance.now()
  const ev=neuralDir?infer(x):undefined
  const c=prepare(mono12k(x),12000,ev)
  const {plan}=c
  const beats=c.tempo.map(r=>r.time).filter(t=>t>=0&&t<c.duration)
  const bars=Array.from(c.downbeats).filter(t=>t>=0&&t<c.duration)
  const mode=t=>rhythm(c,t).mode
  const locked=beats.filter(t=>mode(t)==='beat')
  const audible=beats.filter(t=>mode(t)!=='free')
  const boost=[]
  for(let t=.5;t<c.duration;t+=.25){
    if(mode(t)!=='free')continue
    const r=new Ride(c)
    r.boost(t)
    boost.push([t,r.boostVerdict])
  }
  rows.push({seed,kind,sha256:sha(x),seconds:c.duration,beats,bars,locked,audible,bpm:c.bpm,signature:c.meter&&[c.meter.numerator,c.meter.denominator],groups:c.meter?.groups??[],
    neural:c.tracking.neural,path:c.tracking.path,modes:c.timing,boost,markers:plan.peaks.map(w=>[w.start,w.source]),
    maxError:plan.checked.maxError,misses:plan.checked.misses,attempts:plan.audit.attempts,fallback:plan.audit.fallback,
    ms:performance.now()-start})
  console.log(seed,kind,c.bpm,bars.length)
}
seal(out,{schema:1,split,key,neural:!!neuralDir,rows})
