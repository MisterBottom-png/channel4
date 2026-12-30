import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha,seal,unseal} from '../inputs.mjs'
import {held,gates} from '../ghost/nomination.mjs'
import {development,paths} from './feed.mjs'
import {measures} from './effect.mjs'

export function annotated(root,key,record){
 const {path,fold}=paths(root,'',key)
 const source=unseal(path+'.json')
 const label=path+'-target.json'
 const targets=unseal(label)
 assert.equal(record.source,sha(file(path+'.json')))
 assert.equal(targets.source,record.source)
 assert.equal(targets.fold,fold);assert.equal(source.fold,fold)
 assert.equal(targets.labels.length,source.rows.length)
 const tags=targets.labels.map((t,i)=>{
    const row=source.rows[i]
    assert.equal(t.seed,row.seed)
    return {...t,duration:row.duration}
 })
 return {tags,target:sha(file(label))}
}
function replay(root,name){
 const {spec,lock}=held()
 const sets={}
 for(const key of development){
    const f=join(root,key+'-prior.json'),record=unseal(f)
    assert.equal(record.lock,lock)
    assert.equal(record.code,sha(file(new URL('./feed.mjs',import.meta.url))))
    const {tags,target}=annotated(root,key,record)
    const q=measures(tags,record.calls)
    const {body,confusion,extra}=q.details[50]
    const fp=q.counts.map(c=>c[1]-c[2]-c[4])
    if(spec.measured.sets[key]){
       assert.deepEqual(q.counts,spec.measured.sets[key].counts)
       assert.equal(target,spec.measured.sets[key].target)
    }
    if(key==='stress-dev')assert.equal(confusion.bass.wrong[0],31)
    sets[key]={prior:sha(file(f)),target,...q}
    console.log(key,body.per.map(r=>r.hits+'/'+r.reference).join(' '),body.missing.byClass.join('/'),fp.join('/'),extra?.triple??'')
 }
 assert(gates(sets).pass)
 seal(join(root,name+'.json'),{lock,sets})
}
if(import.meta.main)replay(...process.argv.slice(2))
