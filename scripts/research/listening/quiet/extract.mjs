/** Cache only development inputs to speed up local experiments.
 * The held instruments and recordings are inaccessible to this entrypoint. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {reader,standard} from './sample.mjs'
import {seal,sha,unseal} from '../inputs.mjs'
import {fields,FIELDS} from './fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'

const [root,prior,dest,cache,...ids]=process.argv.slice(2)
export function source(){
 return Object.fromEntries(['extract.mjs','sample.mjs','fields.ts','collisions.mjs','../../../../src/music/transients.ts','../../../../src/music/tiles.ts',
    '../../../../src/music/input.ts'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
}
export function batch(name){
 const panel=reader(root,prior,name)
 const code=source()
 assert.ok(['train','validation'].includes(panel.fold))
 const buf=join(cache,name+'.f32')
 const fd=openSync(buf,'wx',0o600)
 const hash=createHash('sha256')
 const rows=[],labels=[]
 let offset=0,previous
 const begin=performance.now()
 for(let i=0;i<panel.length;i++){
    const {x,seed,tag,reference}=panel.get(i)
    const {pcm,air}=collectInput(x),duration=pcm.length/12000
    const hit=fields(pcm,12000,air)
    if(reference){
       assert.equal(hit.length,reference.n)
       assert.equal(duration,reference.duration??reference.seconds)
    }
    const n=hit.length
    const z=new Float32Array((FIELDS+1)*n)
    for(let j=0;j<n;j++){
       const at=j*(FIELDS+1)
       z[at]=hit[j].frame
       z.set(hit[j].values,at+1)
    }
    assert.ok(z.every(Number.isFinite))
    assert.equal(writeSync(fd,z),z.byteLength)
    hash.update(z)
    rows.push({offset,n,seed,digest:sha(x),duration})
    offset+=n
    if(!standard.includes(name)){
        if(name.startsWith('stress-')&&(i&1))assert.equal(previous,tag.base)
        previous=tag.base
        labels.push(tag)
    }
    if(i%128===127)console.log(name,i+1,offset,Math.round((performance.now()-begin)/1000))
 }
 closeSync(fd)
 assert.deepEqual(code,source())
 const path=join(dest,name+'.json')
 seal(path,{name,fold:panel.fold,code,upstream:panel.digests,rows,width:FIELDS,count:offset,digest:hash.digest('hex')})
 const priorHash=sha(file(path))
 if(standard.includes(name)){
    const v=unseal(join(prior,name+'-truth.json'))
    assert.equal(v.prior,panel.digests.reference)
    assert.equal(v.proof,null)
    assert.equal(v.fold,panel.fold)
    labels.push(...v.labels)
 }
 assert.equal(rows.length,labels.length)
 for(const [i,t] of labels.entries()){
    assert.equal(t.seed,rows[i].seed)
    for(const [k,s] of t.truth)assert.ok(k>=0&&k<3&&s>=0&&s<rows[i].duration)
 }
 seal(join(dest,name+'-target.json'),{source:priorHash,labels,fold:panel.fold})
 console.log(name,rows.length,offset,labels.reduce((z,t)=>z+t.truth.length,0),'sealed',Math.round((performance.now()-begin)/1000))
}
if(import.meta.main)for(const id of ids)batch(id)
