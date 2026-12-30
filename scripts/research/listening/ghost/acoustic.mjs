/** Require every training waveform, legacy proposal and fold to match
 * the locked controls before a new acoustic measurement is admitted. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync,readSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {sha,seal,unseal} from '../inputs.mjs'
import {reader} from '../quiet/sample.mjs'
import {contrast} from '../quiet/counter.mjs'
import {equipment} from '../quiet/collisions.mjs'
import {replacement} from '../quiet/exchange.mjs'
import {FIELDS} from '../quiet/fields.ts'
import {patches,PATCH} from './patch.ts'
const sources=['patch.ts','acoustic.mjs',...['sample.mjs','fields.ts','counter.mjs','collisions.mjs','exchange.mjs'].map(k=>'../quiet/'+k)]
function* recordings(key,root,prior,meta){
 if(['contrast-train','contrast-dev'].includes(key)){
    const train=key.endsWith('train'),seed=train?163317:168147
    const bank=equipment(root,prior,train?'train':'validation')
    for(let i=0;i<meta.rows.length/2;i++)yield* contrast(bank,seed+i,i)
 }else if(['repeat-train','exchange-train'].includes(key)){
    yield* replacement(root,prior,key==='exchange-train').cases()
 }else{
    const p=reader(root,prior,key)
    for(let i=0;i<p.length;i++)yield p.get(i)
 }
}
export function attach(root,prior,cache,folder,dest,key){
 const source=join(root,'features',key+'.json')
 const meta=unseal(source)
 assert.ok(['train','validation'].includes(meta.fold))
 const fd=openSync(join(dest,key+'.patch'),'wx',0o600)
 const base=openSync(join(cache,key+'.f32'),'r')
 const hash=createHash('sha256'),first=createHash('sha256')
 let i=0,offset=0
 const start=performance.now()
 for(const {x,seed} of recordings(key,root,prior,meta)){
    const row=meta.rows[i]
    assert.equal(seed,row.seed)
    assert.equal(sha(x),row.digest)
    const old=new Float32Array(row.n*(FIELDS+1))
    assert.equal(readSync(base,old),old.byteLength)
    first.update(old)
    const v=new Float32Array(row.n*PATCH)
    const hp=patches(x)
    for(let j=0;j<row.n;j++)hp.write(old[j*(FIELDS+1)],v,j*PATCH)
    assert.ok(v.every(Number.isFinite))
    hash.update(v)
    assert.equal(writeSync(fd,v),v.byteLength)
    offset+=row.n;i++
    if(i%256===0)console.log(key,i,offset,Math.round((performance.now()-start)/1000))
 }
 closeSync(base);closeSync(fd)
 assert.equal(first.digest('hex'),meta.digest)
 assert.equal(i,meta.rows.length)
 assert.equal(offset,meta.count)
 const code=Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
 seal(join(folder,key+'-patch.json'),{name:key,fold:meta.fold,code,source:sha(file(source)),width:PATCH,count:offset,digest:hash.digest('hex')})
 console.log(key,'sealed',i,offset,Math.round((performance.now()-start)/1000))
}
if(import.meta.main)for(const key of process.argv.slice(7))attach(...process.argv.slice(2,7),key)
