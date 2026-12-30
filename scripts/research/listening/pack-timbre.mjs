/** Coalesce all operations up to the final readout into exact integer
 * convolutions and a scale per output channel. This script never opens
 * reference data. Supply a sealed checkpoint and a new filename. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {sha,unseal} from './inputs.mjs'
import {timbreHash,timbreLayout,readTimbre} from '../../../src/music/timbre.ts'

export function pack(checkpoint,wasm='engine/timbre.wasm'){
 const {model:{mix:group,line,gaps,delays,mode,parameters},state}=unseal(checkpoint)
 assert.equal(mode,'joint','Only export full joint models')
 const code=file(wasm)
 const chunks=[]
 let count=0
 for(const {name,input:n,output:m,gap} of timbreLayout(group,line,gaps,delays).flat()){
  const w=state[name+'.weight'],bias=state[name+'.bias']
  const taps=gap?3:1,span=taps*n
  const proj=Buffer.alloc(span*m),meta=Buffer.alloc(m*8)
  assert.equal(w.length,m*span);assert.equal(bias.length,m)
  for(let o=0;o<m;o++){
   const values=Array.from({length:span},(_,i)=>{
    const lag=Math.floor(i/n),k=i%n
    const scale=name==='group.enter'||(name==='channel.enter'&&k<32)?127:32
    return w[(o*n+k)*taps+lag]/scale
   })
   const s=Math.fround(Math.max(...values.map(Math.abs),1e-8)/127)
   for(let j=0;j<span;j++)proj.writeInt8(Math.round(values[j]/s),o*span+j)
   meta.writeFloatLE(s,4*o)
   meta.writeFloatLE(bias[o],4*(o+m))
  }
  count+=w.length+bias.length
  chunks.push(proj,meta)
 }
 assert.equal(count,parameters)
 const data=Buffer.concat(chunks).toString('base64')
 const header={version:1,group,line,gaps,delays,data,kernel:sha(code)}
 const packed={...header,program:code.toString('base64'),digest:timbreHash(header)}
 assert.ok(readTimbre(packed).simd)
 return packed
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const [checkpoint,dest]=process.argv.slice(2)
 const result=pack(checkpoint)
 save(dest,JSON.stringify(result)+'\n',{flag:'wx'})
 console.log(sha(file(checkpoint)),sha(file(dest)),file(dest).length)
}
