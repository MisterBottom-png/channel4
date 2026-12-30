/** Registered additional evaluations. Repeated-seed evaluations have
 * the development instrument identities, with fresh schedules. Fresh
 * tests have new identities. Wire interventions come in matched triples. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {sha} from '../inputs.mjs'
import {reader as old} from '../quiet/sample.mjs'
import {schedule,equipment,collide} from '../quiet/collisions.mjs'
import {instruments} from '../percussion/mixes.mjs'
import {render} from '../percussion/density.mjs'
import {coupling} from './coupling.mjs'

export const stress='stress-replica',dense='density-replica',wire='wire-blind'
export const fresh=['strings-fresh','stress-fresh',stress,dense,wire]
export const historical=['first-reserve','broad-reserve','noise-reserve','hidden']
const origin=path=>sha(file(new URL(path,import.meta.url)))
export function reader(root,prior,set,permit=false){
 if(!permit)throw Error('Only for the post-lock evaluation')
 if(set===stress){
    const tasks=[0,1].flatMap(j=>schedule('stress-dev').map(t=>({...t,
       i:t.i+120*j,seed:238109+t.i+120*j})))
    const bank=equipment(root,prior,'validation')
    const digests={stock:bank.digest,generator:origin('../quiet/collisions.mjs'),schedule:sha(JSON.stringify(tasks))}
    assert.equal(tasks.length,480)
    return {digests,length:tasks.length,get(i){
       const {x,...tag}=collide(bank,tasks[i])
       return {x,tag}
    }}
 }
 if(set===dense){
    const {bank,digest}=instruments(join(prior,'stock'),'validation')
    const digests={stock:digest,generator:origin('../percussion/density.mjs')}
    return {digests,length:224,get(i){
       const {x,...tag}=render(bank,252501+i,'validation',i)
       return {x,tag}
    }}
 }
 if(set===wire){
    const panel=coupling(root,prior,join(root,'..','ghost'),wire,true)
    const cases=panel.cases()
    let cursor=0
    const digests={stock:panel.source,generator:origin('./coupling.mjs')}
    assert.equal(panel.n,144)
    return {digests,length:panel.n*3,get(i){
        assert.equal(i,cursor++)
        const r=cases.next()
        assert.ok(!r.done)
        return r.value
    }}
 }
 return old(root,prior,set,true)
}
