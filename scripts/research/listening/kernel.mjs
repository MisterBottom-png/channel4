/** Compare full packed and full precision local weights and the blend at the
 * last overlapping window. No label access. Order results by offset. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {netFiles,moduleAt,project,sha,samples,seal,bytes} from './inputs.mjs'
const [root,pcm,out,fp32]=process.argv.slice(2)
const {instantiate,sliceAudio,windows,frameCount,merge}=await moduleAt(root,'src/music/beat-model.ts')
const {mono48k,mono12k}=await moduleAt(root,'src/music/input.ts')
const {prepare}=await moduleAt(root,'src/prepare.ts')
const library=JSON.parse(file(join(root,'engine/library.json')))
const cache=new Float32Array(bytes(join(root,'engine/library.bin')))
assert.equal(sha(cache),library.hash)
for(const [path,digest] of Object.entries(library.engine))assert.equal(sha(file(join(root,path))),digest)
function init(path){
  const data=netFiles(root,path)
  const start=performance.now(),predict=instantiate(data)
  return {predict,ms:performance.now()-start,bytes:data.weights.byteLength,sha256:sha(new Uint8Array(data.weights))}
}
const half=init(),single=fp32&&init(fp32)
// Verify the layout as well as the element count. A previous local
// research export used an incompatible convolution packing order.
if(single)assert.equal(single.sha256,'f19bb8abbd7636adb5a7aef5567cff04ae17184f0d983cbe4202961d53c5b4cb','Repack small0.ckpt using engine/export.py --fp32')
const bytesRam=new WebAssembly.Instance(new WebAssembly.Module(netFiles(root).wasm)).exports.memory.buffer.byteLength
function blend(n,windows,parts){
  const beat=new Float32Array(n),bar=new Float32Array(n),sum=new Float32Array(n)
  windows.forEach((start,i)=>{
    const part=parts[i],len=part.beat.length
    for(let j=0;j<len;j++){
      const w=Math.min(j+6,len-j+5,200)
      beat[start+j]+=w*part.beat[j];bar[start+j]+=w*part.bar[j];sum[start+j]+=w
    }
  })
  for(let j=0;j<n;j++){
    assert.ok(sum[j]>0)
    beat[j]/=sum[j];bar[j]/=sum[j]
  }
  return {beat,bar}
}
function delta(a,b){
  const cells=a.length
  let sum=0,max=0,flips=0
  for(let i=0;i<cells;i++){
    const d=Math.abs(a[i]-b[i])
    sum+=d;max=Math.max(max,d);flips+=Number((a[i]>=0)!==(b[i]>=0))
  }
  return {cells,mean:sum/cells,max,flips}
}
function report(chart){
  const {tempo,downbeats,plan}=chart
  return {beats:tempo.map(p=>p.time).filter(t=>t>=0&&t<chart.duration),bars:Array.from(downbeats),
    meter:chart.meter&&[chart.meter.numerator,chart.meter.denominator],crests:plan.peaks.map(w=>w.start),
    geometry:sha(JSON.stringify(plan.peaks)),maxError:plan.checked.maxError,attempts:plan.audit.attempts}
}
const rows=[]
for(const item of project(root)){
  const {a,b,pcmSHA256}=await samples(root,pcm,item)
  const x=mono48k(a,b),low=mono12k(a,b)
  const {length}=frameCount(x.length),offsets=windows(length)
  const t=performance.now(),parts=offsets.map(o=>half.predict(sliceAudio(x,o)))
  const first=merge(length,parts),ms=performance.now()-t
  const reversed=Array(parts.length)
  for(let j=parts.length-1;j>=0;j--)reversed[j]=parts[j]
  assert.deepEqual(merge(length,reversed),first)
  const mixed=blend(length,offsets,parts)
  const entry=library.entries.find(e=>e.sha256===sha(file(item.file)))
  if(entry){
    assert.equal(entry.length,length)
    assert.deepEqual(cache.subarray(entry.index,entry.index+length),first.beat)
    assert.deepEqual(cache.subarray(entry.index+length,entry.index+length*2),first.bar)
  }
  const row={id:item.id,sha256:sha(file(item.file)),pcmSHA256,frames:length,windows:offsets.length,
    overlap:offsets.length>1?offsets.at(-2)+1488-offsets.at(-1):0,cache:!!entry,ms,
    first:report(prepare(low,12000,first)),blend:report(prepare(low,12000,mixed)),
    blendBeat:delta(first.beat,mixed.beat),blendBar:delta(first.bar,mixed.bar)}
  const cuts=offsets.slice(0,-1).map(o=>o+1488)
  const edges=e=>cuts.map(i=>Math.abs(e.beat[i]-e.beat[i-1]))
  row.edges={first:edges(first),blend:edges(mixed)}
  if(single){
    const t=performance.now(),ref=merge(length,offsets.map(o=>single.predict(sliceAudio(x,o))))
    row.ms32=performance.now()-t
    row.floatBeat=delta(first.beat,ref.beat);row.floatBar=delta(first.bar,ref.bar)
    row.fullPrecision=report(prepare(low,12000,ref))
  }
  rows.push(row)
  console.log(item.id,ms,row.overlap,row.cache,row.blendBeat.flips)
}
seal(out,{schema:1,bytesRam,half,single,rows})
