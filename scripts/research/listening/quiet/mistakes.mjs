/** Assign development-only extras on the full sets, including positives.
 * Temporal associations are a symptom and do not determine causality. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {pair} from '../metrics.mjs'
import {unseal,seal,sha} from '../inputs.mjs'
import {names} from '../percussion/attacks.mjs'
function label(row,calls,tally){
 const source=row.actors??row.truth.map(([kind,time])=>({kind,time}))
 for(let k=0;k<3;k++){
    const kind=names[k]
    const hits=source.filter(t=>t.kind===k).sort((a,b)=>a.time-b.time)
    const pred=calls.filter(x=>x[0]===k).map(x=>x[1])
    const match=pair(hits.map(t=>t.time),pred,.05).matches
    const used=new Set(match.map(g=>g.j))
    const say=key=>(tally[key]??=[0,0,0])[k]++
    say('trials')
    for(let i=0;i<pred.length;i++)if(!used.has(i)){
        const t=pred[i]
        say('extra')
        if(!row.truth.length)say('empty')
        const d=a=>Math.abs(a.time-t)
        const close=source.filter(a=>d(a)<=.0500001).sort((a,b)=>d(a)-d(b))
        const type=a=>names[a.kind]??'string'
        if(!close.length){
           const tail=hits.find(g=>t>g.time&&d(g)<.17)
           say(tail?'late repeat':'unassigned')
        }else if(close.some(a=>a.kind===k))say('competition')
        else say('on '+type(close[0]))
    }
    for(const [j,h] of hits.entries()){
        const matched=match.some(m=>m.i===j)
        if(h.weak)say(matched?'ghost seen':'ghost missed')
        if(h.level<=.15)say(matched?'quiet seen':'quiet missed')
        if(!matched)say('missed')
    }
 }
}
const [root,name,out]=process.argv.slice(2)
const p=join(root,name+'-predictions.json')
const {results}=unseal(p),verified=unseal(join(root,name+'-verified.json'))
assert.equal(verified.observed,sha(file(p)))
const report={}
for(const [set,versions] of Object.entries(results)){
 const {fold,labels}=unseal(join(root,'features',set+'-target.json'))
 assert.equal(fold,'validation')
 const tests={}
 for(const [key,preds] of Object.entries(versions)){
    const tally={}
    for(const [j,row] of labels.entries())label(row,preds[j],tally)
    assert.deepEqual(tally.extra??[0,0,0],verified.audit[key].sets[set].map(r=>r[1]-r[2]))
    if(['density-check','stress-dev','select','strings-dev'].includes(set)){
       const {extra,empty,trials,missed,...other}=tally
       console.log(set,key,extra?.join('/'),Object.entries(other).map(([k,v])=>k.replace(' ','-')+'='+v.join('/')).join(' '))
    }
    tests[key]=tally
 }
 report[set]=tests
}
seal(join(root,out+'.json'),{report,source:sha(file(p)),script:sha(file(new URL(import.meta.url)))})
