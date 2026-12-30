/** Candidate times come only from the verified old cache. Compute a
 * low-frequency view without reading any event targets or test audio. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync,readSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {seal,sha,unseal} from '../inputs.mjs'
import {reader} from '../quiet/sample.mjs'
import {contrast} from '../quiet/counter.mjs'
import {equipment} from '../quiet/collisions.mjs'
import {replacement} from '../quiet/exchange.mjs'
import {FIELDS} from '../quiet/fields.ts'
import {coupling} from '../ghost/coupling.mjs'
import {mono12k} from '../../../../src/music/input.ts'
import {mixtures} from './mixtures.mjs'
import {paths,development,training} from './feed.mjs'
import {lowPitch,BOTTOM} from './low-pitch.ts'

const sources=['low-pitch.ts','low-cache.mjs','mixtures.mjs','feed.mjs','../ghost/coupling.mjs',
   '../../../../src/music/input.ts',...['sample.mjs','fields.ts','counter.mjs','collisions.mjs','exchange.mjs'].map(k=>'../quiet/'+k)]
const code=()=>Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
function* recordings(key,root,meta){
 const lab=join(root,'..'),q=join(lab,'quiet'),p=join(lab,'percussion')
 if(key.startsWith('contrast-')){
    const train=key.endsWith('train'),seed=train?163317:168147
    const bank=equipment(q,p,train?'train':'validation')
    for(let i=0;i<meta.rows.length/2;i++)yield* contrast(bank,seed+i,i)
 }else if(key==='repeat-train'||key==='exchange-train'){
    yield* replacement(q,p,key==='exchange-train').cases()
 }else if(key.startsWith('add-')||key.startsWith('kit-')){
    yield* mixtures(root,key).cases()
 }else if(key.startsWith('wire-')){
    yield* coupling(q,p,join(lab,'ghost'),key).cases()
 }else{
    const panel=reader(q,p,key)
    for(let i=0;i<panel.length;i++)yield panel.get(i)
 }
}
export function generate(root,cache,key){
 const {raw,fold,path}=paths(root,cache,key)
 const source=path+'.json',meta=unseal(source)
 assert.equal(meta.fold,fold);assert.equal(meta.name,key)
 const fd=openSync(join(cache,key+'.low'),'wx',0o600)
 const base=openSync(raw,'r')
 const hash=createHash('sha256'),first=createHash('sha256')
 const scripts=code()
 let i=0,offset=0
 const start=performance.now()
 try{
   for(const {x,seed} of recordings(key,root,meta)){
      const row=meta.rows[i]
      assert.equal(seed,row.seed)
      assert.equal(sha(x),row.digest)
      const old=new Float32Array(row.n*(FIELDS+1))
      assert.equal(readSync(base,old),old.byteLength)
      first.update(old)
      const v=new Float32Array(row.n*BOTTOM)
      const read=lowPitch(mono12k(x))
      for(let j=0;j<row.n;j++)read(old[j*(FIELDS+1)],v,j*BOTTOM)
      assert.ok(v.every(t=>Number.isFinite(t)&&Math.abs(t)<=1.00001))
      hash.update(v)
      assert.equal(writeSync(fd,v),v.byteLength)
      offset+=row.n;i++
   }
 }finally{closeSync(base);closeSync(fd)}
 assert.equal(first.digest('hex'),meta.digest)
 assert.equal(i,meta.rows.length)
 assert.equal(offset,meta.count)
 assert.deepEqual(scripts,code())
 seal(join(root,key+'-low.json'),{name:key,fold:meta.fold,code:scripts,source:sha(file(source)),width:BOTTOM,count:offset,
      digest:hash.digest('hex')})
 console.log(key,'sealed',i,offset,Math.round((performance.now()-start)/1000))
}
if(import.meta.main){
 const [root,cache,...rest]=process.argv.slice(2)
 const keys=rest[0]==='--dev'?development:rest[0]==='--train'?training:rest
 for(const key of keys)generate(root,cache,key)
}
