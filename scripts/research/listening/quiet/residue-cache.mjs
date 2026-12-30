/** Attach only to the same training/validation waveforms, at exactly
 * the same proposal centers. The reserve set has no cache path here. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync,readSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {sha,seal,unseal} from '../inputs.mjs'
import {reader} from './sample.mjs'
import {contrast} from './counter.mjs'
import {equipment} from './collisions.mjs'
import {replacement} from './exchange.mjs'
import {residue,RESIDUE} from './residue.ts'
import {FIELDS} from './fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {transientInputs} from '../../../../src/music/transients.ts'
const sources=['residue-cache.mjs','residue.ts','sample.mjs','fields.ts','counter.mjs','collisions.mjs',
 'exchange.mjs','../../../../src/music/tiles.ts','../../../../src/music/input.ts','../../../../src/music/transients.ts']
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
function add(root,prior,cache,key){
 const source=join(root,'features',key+'.json')
 const meta=unseal(source)
 assert.ok(['train','validation'].includes(meta.fold))
 const fd=openSync(join(cache,key+'.residual'),'wx',0o600)
 const base=openSync(join(cache,key+'.f32'),'r')
 const hash=createHash('sha256')
 let i=0,offset=0
 const start=performance.now()
 for(const {x,seed} of recordings(key,root,prior,meta)){
    const row=meta.rows[i]
    assert.equal(seed,row.seed)
    assert.equal(sha(x),row.digest)
    const {pcm,air}=collectInput(x)
    const hp=residue(Math.ceil(pcm.length/120),air)
    const hits=transientInputs(pcm,12000,air,hp.observe)
    assert.equal(row.n,hits.length)
    const old=new Float32Array(row.n*(FIELDS+1))
    assert.equal(readSync(base,old),old.byteLength)
    const v=new Float32Array(row.n*RESIDUE)
    for(const [j,obj] of hits.entries()){
        assert.equal(old[j*(FIELDS+1)],obj.frame)
        hp.write(obj.frame,v,j*RESIDUE)
    }
    assert.ok(v.every(Number.isFinite))
    hash.update(v)
    assert.equal(writeSync(fd,v),v.byteLength)
    offset+=hits.length;i++
    if(i%256===0)console.log(key,i,offset,Math.round((performance.now()-start)/1000))
 }
 closeSync(base);closeSync(fd)
 assert.equal(i,meta.rows.length)
 assert.equal(offset,meta.count)
 const code=Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
 seal(join(root,'features',key+'-residual.json'),{name:key,fold:meta.fold,code,source:sha(file(source)),width:RESIDUE,count:offset,digest:hash.digest('hex')})
 console.log(key,'sealed',i,offset,Math.round((performance.now()-start)/1000))
}
if(import.meta.main)for(const key of process.argv.slice(5))add(...process.argv.slice(2,5),key)
