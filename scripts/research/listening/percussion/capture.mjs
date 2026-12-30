/** Frozen 48 kHz observations only. Never materialize test labels here. */
import {readFileSync as file,openSync,writeSync,closeSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {sha,seal} from '../inputs.mjs'
import {collectInput} from '../../../../src/music/tiles.ts'
import {SHAPE,shapeInputs} from '../../../../src/music/hit-shape.ts'
export const rate=48000
export function record(dest,fold,source,links={}){
 const code={}
 for(const k of ['transients','tiles','input','hit-shape','pass']){
   code[k]=sha(file('src/music/'+k+'.ts'))
 }
 code.capture=sha(file(new URL(import.meta.url)))
 const out=openSync(dest+'.f32','wx',0o600)
 const hash=createHash('sha256')
 const rows=[]
 let count=0
 function take(x,seed,reference){
    assert.ok(x instanceof Float32Array)
    const digest=sha(x)
    const now=performance.now()
    const {pcm,air}=collectInput(x)
    const step=performance.now()
    const hits=shapeInputs(pcm,12000,air)
    const end=performance.now()
    const v=new Float32Array(hits.length*(SHAPE+1))
    if(reference)assert.equal(hits.length,reference.length)
    for(const [i,t] of hits.entries()){
      const at=i*(SHAPE+1)
      if(reference){
         const ref=reference[i]
         for(let j=0;j<41;j++)assert.equal(t.values[j],ref[j])
      }
      v[at]=t.frame;v.set(t.values,at+1)
    }
    assert.ok(v.every(Number.isFinite))
    assert.equal(writeSync(out,v),v.byteLength)
    hash.update(v)
    rows.push({seed,offset:count,n:hits.length,digest,duration:pcm.length/12000,cost:[step-now,end-step]})
    count+=hits.length
    if(rows.length%64===0)console.log(fold,rows.length,count)
 }
 function done(){
    closeSync(out)
    seal(dest+'.json',{fold,code,source,links,length:count,width:SHAPE,digest:hash.digest('hex'),rows})
    console.log(fold,rows.length,count,'sealed')
 }
 return {take,done}
}
export function archive(base,set){
 return join(base,set)
}
