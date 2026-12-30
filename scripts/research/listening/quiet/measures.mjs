/** Event reports use measured attack seconds without a learned offset.
 * Matched references are determined on the complete panel before
 * assigning recall to overlapping slices. No out-of-slice detection can
 * steal a match from a different reference in a sliced re-evaluation. */
import {strict as assert} from 'node:assert'
import {events,names} from '../percussion/attacks.mjs'
import {pair} from '../metrics.mjs'

const zero=()=>[0,0,0]
export function summary(observations,predictions,tol=.05){
 const labels=observations.map(t=>({...t,actors:t.actors?.map(a=>
    a.kind===9?{...a,family:a.articulation||'strings'}:a)}))
 const {body,confusion,trial}=events(labels,predictions,tol)
 const subsets={}
 const recalls={}
 const item=name=>recalls[name]??={positive:zero(),matched:zero()}
 const inc=(name,k,match)=>{
    const g=item(name)
    g.positive[k]++
    if(match)g.matched[k]++
 }
 const turn={count:0,calls:zero()}
 const groups=new Map()
 for(const [i,t] of labels.entries()){
    const hyp=predictions[i]
    const tag=name=>{
      if(!groups.has(name))groups.set(name,[])
      groups.get(name).push(i)
    }
    const actors=t.actors||t.truth.map(([kind,time])=>({kind,time}))
    if(t.kit)tag('kit-'+t.kit)
    if(t.mode)tag('mode-'+t.mode)
    const turns=actors.map(a=>a.turn).filter(x=>x!=null)
    turn.count+=turns.length
    if(t.truth.length){
       tag('positive')
       if(actors.length>1)tag('overlap')
       if(t.truth.length>1)tag('multi')
       if(actors.some(e=>e.kind>2))tag('melodic')
       if(t.mode==='masked'||t.mode==='quiet')tag('masked')
    }else{
       tag('negative')
       if(t.kit)tag('empty-'+t.kit)
    }
    for(const [k,name] of names.slice(0,3).entries()){
       const hits=actors.filter(a=>a.kind===k).sort((a,b)=>a.time-b.time)
       const calls=hyp.filter(x=>x[0]===k).map(x=>x[1])
       turn.calls[k]+=calls.filter(at=>turns.some(q=>Math.abs(q-at)<=tol+1e-7)).length
       const truth=hits.map(a=>a.time)
       assert.deepEqual(truth,t.truth.filter(x=>x[0]===k).map(x=>x[1]).sort((a,b)=>a-b))
       const accepted=new Set(pair(truth,calls,tol).matches.map(r=>r.i))
       for(const [j,g] of hits.entries()){
           const matched=accepted.has(j)
           inc('all',k,matched)
           if(g.weak)inc('ghost',k,matched)
           if(g.level<=.15)inc('low',k,matched)
           if(g.level>.15)inc('strong',k,matched)
           if(actors.some(a=>a.kind<3&&a.kind!==k&&Math.abs(a.time-g.time)<=.05))
               inc('concurrent',k,matched)
           if(actors.some(a=>a.kind>=3&&Math.abs(a.time-g.time)<=.05))
               inc('pitchedOverlap',k,matched)
       }
    }
 }
 if(recalls.all){
    assert.deepEqual(recalls.all.matched,body.per.map(r=>r.hits))
    assert.deepEqual(recalls.all.positive,body.per.map(r=>r.reference))
 }
 for(const [name,items] of groups){
    subsets[name]=events(items.map(i=>labels[i]),items.map(i=>predictions[i]),tol).body
 }
 return {body,confusion,trial,subsets,recalls,turn}
}
export function both(tags,hyp){
 const {body,confusion,trial,subsets,recalls,turn}=summary(tags,hyp)
 const s=summary(tags,hyp,.025)
 return {body,confusion,trial,subsets,recalls,turn,strict:{body:s.body,recalls:s.recalls}}
}
export function line(set,name,r){
 const v=r.body,fmt=n=>n==null?'—':(100*n).toFixed(2)
 console.log(set,name,...[v.total.precision,v.total.recall,v.total.f1,v.macro,r.strict.body.total.f1].map(fmt),
            v.missing.count,v.missing.rate==null?'—':v.missing.rate.toFixed(2),
            'snare',...[v.per[1].precision,v.per[1].recall].map(fmt),
            r.recalls.ghost?'ghost '+r.recalls.ghost.matched[1]+'/'+r.recalls.ghost.positive[1]:'')
}
