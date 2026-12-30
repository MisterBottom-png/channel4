/** New training and development comparisons only. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {seal,sha} from '../inputs.mjs'
import {fields,FIELDS} from '../quiet/fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {patches,PATCH} from '../ghost/patch.ts'
import {mixtures} from './mixtures.mjs'
const sources=['../ghost/patch.ts','mixtures.mjs','features.mjs','../ghost/contacts.json','sources.json','../percussion/banks.json',
   '../quiet/fields.ts','../percussion/nuisances.mjs','../../../../src/music/tiles.ts','../../../../src/music/input.ts',
   '../../../../src/music/transients.ts']
const code=()=>Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
function attach(extra,cache,key){
 const panel=mixtures(extra,key)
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
    const pos=rows.length%8
    assert.equal(pos,tag.mask)
    if(!pos)assert.equal(tag.digest,sha(x))
    else{
       const prior=labels[labels.length-pos]
       for(const key of ['digest','seed','carry','gain','distort','wet','echo','late'])assert.equal(tag[key],prior[key])
       assert.deepEqual(tag.added,prior.added)
       assert.deepEqual(tag.parts,prior.parts)
       assert.deepEqual(tag.actors.filter(a=>a.role!=='add'),prior.actors)
       assert.deepEqual(tag.actors.filter(a=>a.role==='add'),prior.added.filter(a=>pos&(1<<a.kind)))
       assert.notEqual(tag.digest,sha(x))
    }
    assert(x.every(t=>Math.abs(t)<.961))
    rows.push({offset,n,seed,digest:sha(x),duration:pcm.length/12000})
    labels.push(tag)
    offset+=n
    if(rows.length%256===0)console.log(key,rows.length,offset,Math.round((performance.now()-start)/1000))
 }
 closeSync(base);closeSync(bin)
 assert.equal(rows.length,panel.n*8)
 assert.deepEqual(code(),data)
 const p=join(extra,key+'.json')
 const record={name:key,fold:panel.fold,code:data,count:offset}
 seal(p,{...record,rows,stock:panel.source,width:FIELDS,digest:first.digest('hex')})
 const source=sha(file(p))
 seal(join(extra,key+'-patch.json'),{...record,source,width:PATCH,digest:hash.digest('hex')})
 seal(join(extra,key+'-target.json'),{source,fold:panel.fold,labels})
 console.log(key,'sealed',rows.length,offset,labels.reduce((z,p)=>z+p.actors.filter(a=>a.weak).length,0)/4,Math.round((performance.now()-start)/1000))
}
if(import.meta.main)for(const key of process.argv.slice(4))attach(...process.argv.slice(2,4),key)
