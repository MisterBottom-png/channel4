/** Attribution after prediction. Pair once per trial before slicing.
 * Control calls near a test position are a false-alarm control; they
 * cannot also be calls paired to a real anchor in the background. */
import {strict as assert} from 'node:assert'
import {pair} from '../metrics.mjs'
import {both} from '../quiet/measures.mjs'

const zero=()=>[0,0,0]
const init=()=>({n:0,negative:0,seconds:0,emptySeconds:0,reference:zero(),calls:zero(),tp:zero(),
                   empty:zero(),active:zero(),weak:0,found:0,overlap:zero(),recovered:zero()})
function add(g,row){
 for(const [k,v] of Object.entries(row)){
   if(Array.isArray(v))v.forEach((value,i)=>g[k][i]+=value)
   else g[k]+=v
 }
 return g
}
export function trial(tag,calls,tol=.05){
 const g=init()
 const neg=!tag.truth.length
 g.seconds=tag.duration
 g.n=1
 if(neg){g.negative=1;g.emptySeconds=tag.duration}
 const notes=tag.actors??tag.truth.map(([kind,time])=>({kind,time}))
 for(let k=0;k<3;k++){
    const refs=notes.filter(x=>x.kind===k).sort((a,b)=>a.time-b.time)
    const pred=calls.filter(t=>t[0]===k).map(t=>t[1])
    const links=pair(refs.map(x=>x.time),pred,tol).matches
    const selected=new Set(links.map(t=>t.i))
    g.reference[k]=refs.length
    g.calls[k]=pred.length
    g.tp[k]=links.length
    if(neg)g.empty[k]=pred.length
    else g.active[k]=pred.length-links.length
    for(const [i,t] of refs.entries()){
       if(k===1&&t.weak){g.weak++;g.found+=Number(selected.has(i))}
       if(notes.some(v=>v.kind<3&&v.kind!==k&&Math.abs(v.time-t.time)<=.0500001)){
          g.overlap[k]++
          g.recovered[k]+=Number(selected.has(i))
       }
    }
 }
 return g
}
export function groups(tags,calls,tol=.05){
 assert.equal(tags.length,calls.length)
 const by={},units=[]
 for(const [i,tag] of tags.entries()){
    const item=trial(tag,calls[i],tol)
    const keys=['all',tag.truth.length?'active':'empty']
    if(tag.kit)keys.push('kit/'+tag.kit)
    if(tag.mode)keys.push('mode/'+tag.mode)
    if(tag.condition&&tag.source&&tag.intervention){
       for(const name of ['all',tag.condition,tag.source,tag.condition+'/'+tag.source])
           keys.push('intervention/'+name+'/'+tag.intervention)
    }
    for(const name of new Set(keys))add(by[name]??=init(),item)
    units.push(item)
 }
 const r=by.all
 const test=both(tags,calls)[tol===.05?'body':'strict']
 const base=tol===.05?test:test.body
 const total=a=>a.reduce((s,v)=>s+v,0)
 assert.equal(total(r.tp),base.total.hits)
 assert.equal(total(r.empty)+total(r.active),base.total.extra)
 assert.equal(total(r.empty),base.missing.count)
 return {by,units}
}

function links(tag,pred,tol){
 const notes=tag.actors.filter(t=>t.kind===1).sort((a,b)=>a.time-b.time)
 const times=pred.filter(t=>t[0]===1).map(t=>t[1])
 const matches=pair(notes.map(t=>t.time),times,tol).matches
 const accepted=new Set(matches.map(m=>m.j))
 return {all:times,found:new Set(matches.map(m=>notes[m.i].time)),
         extra:times.filter((_,i)=>!accepted.has(i))}
}
export function interventions(tags,calls,tol=.05){
 assert.equal(tags.length,calls.length)
 assert.equal(tags.length%3,0)
 const out={}
 const fresh=()=>({trials:0,direct:0,wrong:0,soft:0,scaled:0,softOnly:0,scaledOnly:0,both:0,
                   softClean:0,scaledClean:0,wireKicks:0,buzz:0,extra:0})
 for(let i=0;i<tags.length;i+=3){
    const t=tags.slice(i,i+3)
    const a=links(t[0],calls[i],tol),b=links(t[1],calls[i+1],tol),c=links(t[2],calls[i+2],tol)
    assert.deepEqual(t.map(x=>x.intervention),['absent','soft','scaled'])
    assert(t.every(x=>x.digest===t[0].digest&&x.seed===t[0].seed&&x.source===t[0].source))
    const bed=t[0].actors
    const added=t[1].actors.slice(bed.length)
    assert.deepEqual(t[1].actors,t[2].actors)
    assert.deepEqual(t[1].actors.slice(0,bed.length),bed)
    assert(added.every(t=>t.kind===1&&t.weak&&t.role==='direct'))
    const row=fresh()
    row.trials=1
    row.extra=a.extra.length
    const kick=bed.filter(g=>g.kind===0).map(g=>g.time).sort((u,v)=>u-v)
    row.wireKicks=kick.length
    row.buzz=pair(kick,a.extra,tol).matches.length
    for(const {time} of added){
       const left=b.found.has(time),right=c.found.has(time)
       const wrong=a.extra.some(x=>Math.abs(x-time)<=tol+1e-7)
       row.direct++
       if(wrong)row.wrong++
       if(left)row.soft++
       if(right)row.scaled++
       if(left&&right)row.both++
       if(left&&!right)row.softOnly++
       if(right&&!left)row.scaledOnly++
       if(left&&!wrong)row.softClean++
       if(right&&!wrong)row.scaledClean++
    }
    for(const k of ['all',t[0].condition,t[0].source,t[0].source+'/'+t[0].condition]){
       add(out[k]??=fresh(),row)
    }
 }
 return out
}
