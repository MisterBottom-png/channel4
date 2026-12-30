/** Establish cache equivalence on prepared 48 kHz stereo. Never update
 * the frozen index. Require bit agreement with full live inference. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {strict as assert} from 'node:assert'
import {netFiles,sha,project,samples,bytes} from './inputs.mjs'
import {instantiate,sliceAudio,windows,frameCount,merge} from '../../../src/music/beat-model.ts'
import {collectInput} from '../../../src/music/tiles.ts'
import {mono48k,mono12k} from '../../../src/music/input.ts'
const [pcm,out,mode]=process.argv.slice(2)
const library=JSON.parse(file('engine/library.json'))
const cache=new Float32Array(bytes('engine/library.bin'))
assert.equal(sha(cache),library.hash)
const sources={...library.engine}
for(const [path,digest] of Object.entries(sources))assert.equal(sha(file(path)),digest)
for(const name of ['src/music/tiles.ts','src/music/mp3.ts','src/math.ts','engine/library.json','engine/library.bin'])
 sources[name]=sha(file(name))
const infer=mode==='--frontend-only'?null:instantiate(netFiles('.'))
const rows=[]
for(const item of project('.').filter(i=>i.set==='assets')){
 const {a,b,count,skip,pcmSHA256}=await samples('.',pcm,item)
 const source=file(item.file),sha256=sha(source)
 const entry=library.entries.find(e=>e.sha256===sha256)
 assert.equal(entry.bytes,source.length)
 const old=mono48k(a,b),low=mono12k(a,b)
 const {guide,pcm:base}=collectInput(a,b,true)
 const {length}=frameCount(guide.length)
 assert.equal(entry.length,length)
 const row={...entry,frames:count,skip,pcmSHA256,monoSHA256:sha(guide),guideMatches:sha(guide)===sha(old),firMatches:sha(base)===sha(low)}
 if(infer){
   const parts=windows(length).map(offset=>infer(sliceAudio(guide,offset)))
   const {beat,bar}=merge(length,parts)
   const {index}=entry
   assert.equal(sha(cache.subarray(index,index+length)),sha(beat))
   assert.equal(sha(cache.subarray(index+length,index+length*2)),sha(bar))
   row.evidenceSHA256=sha(cache.subarray(index,index+length*2))
 }
 rows.push(row)
 console.log(item.id,row.guideMatches,row.firMatches,!!row.evidenceSHA256)
}
assert.equal(rows.length,library.entries.length)
const manifest={version:1,input:'gapless-48k-phase-v2',precision:'small0 split FP16, FP32 CPU, 50 Hz, 1500/6 first',sources,entries:rows}
if(infer){
 const s=JSON.stringify(manifest,null,2)+'\n'
 if(mode==='--check')assert.equal(file(out,'utf8'),s)
 else save(out,s,{flag:'wx'})
}
