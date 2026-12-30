/** Controlled replacement of one-shot *training* percussion. All versions
 * of an impulse and its corresponding mixture stay in that same fold.
 * Neither validation nor blind samples enter the roster. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {sha,seal,unseal} from '../inputs.mjs'
import {equipment,collide,schedule} from './collisions.mjs'
import {contrast} from './counter.mjs'
import {instruments,mix} from '../percussion/mixes.mjs'
import {fields,FIELDS} from './fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
const sources=['exchange.mjs','excitation.json','excitation.py','fields.ts','counter.mjs','collisions.mjs',
 '../percussion/mixes.mjs','../percussion/nuisances.mjs','../../../../src/music/tiles.ts',
 '../../../../src/music/input.ts','../../../../src/music/transients.ts']
const groups=['kick','snare','cymbals']
export function replacement(root,prior,augmented){
 const bank=equipment(root,prior,'train')
 const index=join(root,'material','inventory.json')
 const m=unseal(index)
 assert.equal(m.previous.extended,bank.digest)
 const original=instruments(join(prior,'stock'),'train')
 assert.equal(m.previous.initial,original.digest)
 assert.equal(m.manifest,sha(file(new URL('./excitation.json',import.meta.url))))
 const extra=m.rows.map(r=>{
    assert.equal(r.bank,'vcsl')
    assert.equal(r.fold,'train')
    const raw=file(join(root,'material',r.key+'.f32'))
    assert.equal(sha(raw),r.key)
    assert.ok(groups.indexOf(r.kind)>0)
    return {x:new Float32Array(new Uint8Array(raw).buffer),id:r.blob,kind:groups.indexOf(r.kind),name:r.bank}
 })
 const roster=augmented?original.bank.filter(x=>x.kind!==1&&x.kind!==2):original.bank
 if(augmented)for(const name of bank.kitNames){
    // Kit is the source of the kick. No samples cross a partition.
    for(const k of [1,2]){
       bank.kitMap[name][k]=extra.filter(t=>t.kind===k)
       for(const t of bank.kitMap[name][k])roster.push({...t,name})
    }
 }
 const tasks=schedule('stress-train')
 return {
   digests:{extended:bank.digest,original:original.digest,new:sha(file(index))},
   *cases(){
      for(let i=0;i<432;i++)for(const g of contrast(bank,175301+i,i))yield {...g,group:'matched'}
      for(const task of tasks.slice(0,384))yield {...collide(bank,{...task,seed:176502+task.i}),group:'ongoing'}
      // Swap only recorded sources of room-train. Some negative and kick-only
      // examples will be exactly equal in both conditions. No evaluation reuse.
      for(let i=0;i<900;i++){
         const seed=51001+2*i+Math.floor(i/15)%2
         yield {...mix('room-train',seed,roster),seed,group:'room'}
      }
   }
 }
}
function generate(root,prior,cache,key){
 assert.ok(['exchange-train','repeat-train'].includes(key))
 const p=replacement(root,prior,key==='exchange-train')
 const fd=openSync(join(cache,key+'.f32'),'wx',0o600)
 const hash=createHash('sha256')
 const rows=[],labels=[]
 let offset=0
 for(const {x,...tag} of p.cases()){
    const {pcm,air}=collectInput(x)
    const hits=fields(pcm,12000,air)
    const v=new Float32Array(hits.length*(FIELDS+1))
    for(const [j,obj] of hits.entries()){
        v[j*(FIELDS+1)]=obj.frame
        v.set(obj.values,j*(FIELDS+1)+1)
    }
    assert.ok(v.every(Number.isFinite))
    hash.update(v)
    assert.equal(writeSync(fd,v),v.byteLength)
    rows.push({offset,n:hits.length,seed:tag.seed,duration:pcm.length/12000,digest:sha(x)})
    labels.push(tag)
    offset+=hits.length
    if(rows.length%144===0)console.log(key,rows.length,offset)
 }
 closeSync(fd)
 const code=Object.fromEntries(sources.map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
 const path=join(root,'features',key+'.json')
 const fold='train'
 seal(path,{name:key,fold,code,digests:p.digests,rows,width:FIELDS,count:offset,digest:hash.digest('hex')})
 seal(join(root,'features',key+'-target.json'),{source:sha(file(path)),labels,fold})
 console.log(key,rows.length,offset,labels.reduce((z,t)=>z+t.truth.length,0),'sealed')
}
if(import.meta.main)for(const key of process.argv.slice(5))generate(...process.argv.slice(2,5),key)
