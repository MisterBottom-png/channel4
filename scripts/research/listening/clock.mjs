/** Measure the runtime's two FIRs at non-grid sample positions including
 * tile seams. Reference is the injected location in retained 48 kHz PCM. */
import {strict as assert} from 'node:assert'
import {moduleAt,netFiles} from './inputs.mjs'
const root=process.argv[2]||'.'
const {mono12k,mono48k}=await moduleAt(root,'src/music/input.ts')
const tiled=process.argv.includes('--tiled')?(await moduleAt(root,'src/music/tiles.ts')).collectInput:undefined
const {frameCount,windows,sliceAudio}=await moduleAt(root,'src/music/beat-model.ts')
const {logMels}=await moduleAt(root,'src/music/mel.ts')
const {features}=await moduleAt(root,'src/music/features.ts')
const {wasm,filter}=netFiles(root)
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports
new Float32Array(w.memory.buffer,w.filter(),147*544).set(new Float32Array(filter))
const frames=64*48000+293
const at=[821,13577,18119,24221,67847,89889,100113,133244,147723,243777,327791,363097,410831,
 1488*960-703,1488*960+1549,2976*960-1399,2976*960+5009,frames-4445,frames-399]
const x=new Float32Array(frames)
for(const i of at)x[i]=.8
const mix=r=>tiled?tiled(x,r,true).guide:mono48k(x,r)
const y=tiled?tiled(x).pcm:mono12k(x),inverted=mix(x.map(z=>-z)),empty=mix(new Float32Array(frames))
if(tiled){assert.deepEqual(y,mono12k(x));assert.deepEqual(inverted,x);assert.deepEqual(empty,x)}
const f=features(y,12000)
const offsets=windows(frameCount(frames).length)
const rows=at.map(i=>({i,ms:i/48,anti:inverted[i],one:empty[i]}))
function location(arr,i,r){
  let j=Math.round(i)
  for(let n=Math.max(0,j-r);n<Math.min(arr.length,Math.round(i)+r+1);n++)if(Math.abs(arr[n])>Math.abs(arr[j]))j=n
  return j
}
for(const row of rows){
  const k=location(y,row.i/4,18)
  row.delta12=k-row.i/4
  const peak=location(f.onset,row.i/480,4)
  row.onsetMs=peak*10-row.ms
  row.delta22=[]
}
const shared=new Map()
let mismatch=0,overlap=0
for(const offset of offsets){
  const s=sliceAudio(x,offset),base=Math.max(0,offset-6)
  const n=Math.min(1500,s.length+12),end=Math.min(s.length,offset-6+n)
  const count=(end-base)*441+953
  const a=new Float32Array(w.memory.buffer,w.source(),Math.ceil(count*320/147)+544)
  a.fill(0);a.set(s.signal,s.skip);assert.equal(w.resample(count),count)
  const b=new Float32Array(w.memory.buffer,w.samples(),count)
  for(const row of rows){
    const target=row.i*147/320-(base-2)*441
    if(target>=15&&target<count-15)row.delta22.push(location(b,target,10)-target)
  }
  const m=new Float32Array((end-base)*128)
  logMels(b,base,s.resampled,end-base,m)
  for(let j=base;j<end;j++){
    const v=m.subarray((j-base)*128,(j-base+1)*128)
    assert.ok(v.every(Number.isFinite))
    if(shared.has(j)){overlap++;if(!v.every((x,k)=>x===shared.get(j)[k]))mismatch++}
    else shared.set(j,v)
  }
}
const maxs=xs=>Math.max(...xs.map(Math.abs))
const result={schema:1,offsets,overlap,mismatch,rows,origin:'first retained decoded sample',
  antiPhaseKept:rows.filter(r=>r.anti>.6).length,
  maximumSamples12:maxs(rows.map(r=>r.delta12)),maximumSamples22:maxs(rows.flatMap(r=>r.delta22))}
console.log(JSON.stringify(result,null,2))
assert.ok(overlap>0&&mismatch===0&&rows.every(r=>r.delta22.length))
assert.ok(result.maximumSamples12<=.51&&result.maximumSamples22<=.51)
