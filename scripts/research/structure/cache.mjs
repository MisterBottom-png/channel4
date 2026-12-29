import { readFileSync as file,writeFileSync as save,existsSync,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { describe,WIDTH } from './inputs.ts'
import { strict as assert } from 'node:assert'
const [root]=process.argv.slice(2)
const cache=join(root,'eval','signals')
const hash=v=>createHash('sha256').update(v).digest('hex')
const key=hash(file('scripts/research/structure/inputs.ts'))
mkdirSync(cache,{recursive:true})
const stamp=join(cache,'stamp.txt')
if(existsSync(stamp))assert.equal(file(stamp,'utf8').trim(),key)
else save(stamp,key+'\n')
console.log(WIDTH,key)
let count=0
const started=performance.now()
for(const phase of ['train','dev']){
  const rows=JSON.parse(file(join(root,'eval',phase+'.json')))
  for(const record of rows){
    const path=join(cache,record.hash+'.f32')
    if(existsSync(path))continue
    const raw=file(join(root,'compact',record.hash+'.f32'))
    assert.equal(hash(raw),record.hash)
    const input=describe(new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4),44100/2048)
    assert.ok(input.every(Number.isFinite))
    save(path,Buffer.from(input.buffer))
    if(++count%50===0)console.log(phase,count,Math.round(performance.now()-started))
  }
}
