import {readFileSync as file,mkdirSync,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {EXTRA,directions} from './directions.ts'
import {bytes,sha,unseal} from './inputs.mjs'
const [root,folds,out]=process.argv.slice(2)
mkdirSync(out,{mode:0o700})
const layout={width:EXTRA,hash:sha(file(new URL('./directions.ts',import.meta.url)))}
save(join(out,'layout.json'),JSON.stringify(layout))
let num=0
for(const k of ['train','dev']){
 for(const r of unseal(join(folds,k+'.json'))){
  const body=bytes(join(root,'compact',r.hash+'.f32'))
  assert.equal(sha(new Uint8Array(body)),r.hash)
  const x=directions(new Float32Array(body),44100/2048)
  save(join(out,r.hash+'.f32'),x,{flag:'wx'})
  if(++num%40===0)console.log(num)
 }
}
console.log(num,layout)
