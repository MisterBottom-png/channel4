/** New training and development comparisons only. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {seal,sha} from '../inputs.mjs'
import {fields,FIELDS} from '../quiet/fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {patches,PATCH} from './patch.ts'
import {coupling} from './coupling.mjs'
const sources=['patch.ts','coupling.mjs','coupled-cache.mjs','contacts.json','../quiet/sources.json','../quiet/collisions.mjs',
   '../quiet/fields.ts','../percussion/nuisances.mjs','../../../../src/music/tiles.ts','../../../../src/music/input.ts',
   '../../../../src/music/transients.ts']
const code=()=>Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
function attach(root,prior,extra,cache,key){
 const panel=coupling(root,prior,extra,key)
 assert.ok(['train','validation'].includes(panel.fold))
 const data=code()
 const bin=openSync(join(cache,key+'.patch'),'wx',0o600)
 const base=openSync(join(cache,key+'.f32'),'wx',0o600)
 const hash=createHash('sha256'),first=createHash('sha256')
 const rows=[],labels=[]
 let offset=0
 const start=performance.now()
 for(const {x,seed,tag} of panel.cases()){
    const {pcm,air}=collectInput(x)
    const inputs=fields(pcm,12000,air)
    const n=inputs.length,old=new Float32Array(n*(FIELDS+1))
    const v=new Float32Array(n*PATCH)
    const hp=patches(x)
    for(let j=0;j<n;j++){
       old[j*(FIELDS+1)]=inputs[j].frame
       old.set(inputs[j].values,j*(FIELDS+1)+1)
       hp.write(inputs[j].frame,v,j*PATCH)
    }
    assert.ok(old.every(Number.isFinite)&&v.every(Number.isFinite))
    first.update(old);hash.update(v)
    assert.equal(writeSync(base,old),old.byteLength)
    assert.equal(writeSync(bin,v),v.byteLength)
    if(rows.length%3===0)assert.equal(tag.digest,sha(x))
    else{
       assert.equal(tag.digest,rows[rows.length-rows.length%3].digest)
       assert.equal(tag.seed,rows.at(-1).seed)
       if(rows.length%3===2)assert.deepEqual(tag.truth,labels.at(-1).truth)
    }
    rows.push({offset,n,seed,digest:sha(x),duration:pcm.length/12000})
    labels.push(tag)
    offset+=n
    if(rows.length%72===0)console.log(key,rows.length,offset,Math.round((performance.now()-start)/1000))
 }
 closeSync(base);closeSync(bin)
 assert.equal(rows.length,panel.n*3)
 assert.deepEqual(code(),data)
 const p=join(extra,key+'.json')
 const record={name:key,fold:panel.fold,code:data,count:offset}
 seal(p,{...record,rows,stock:panel.source,width:FIELDS,digest:first.digest('hex')})
 const source=sha(file(p))
 seal(join(extra,key+'-patch.json'),{...record,source,width:PATCH,digest:hash.digest('hex')})
 seal(join(extra,key+'-target.json'),{source,fold:panel.fold,labels})
 console.log(key,'sealed',rows.length,offset,labels.reduce((z,p)=>z+p.actors.filter(a=>a.weak).length,0)/2,Math.round((performance.now()-start)/1000))
}
if(import.meta.main)for(const key of process.argv.slice(6))attach(...process.argv.slice(2,6),key)
