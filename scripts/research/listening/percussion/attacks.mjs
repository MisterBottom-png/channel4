/** Multi-label event measures with one fixed convention on every source.
 * Attribute a wrong call to at most one nearest excitation within 50 ms.
 * This attribution is diagnostic only. It never replaces event pairing. */
import {strict as assert} from 'node:assert'
import {pair,pool,report,mean} from '../metrics.mjs'

export const names=['kick','snare','cymbals','piano','guitar','bass','plucked','synth','mallet']
const each=[0,1,2],zero=()=>[0,0,0]
const shape=()=>({events:0,hits:zero(),misses:0,wrong:zero()})
export function events(tags,predictions,tol=.05){
 const by=each.map(()=>[]),all=[],trial=[]
 const confusion={}
 const group=name=>confusion[name]??=shape()
 let negative=0,negativeSec=0,seconds=0,calls=zero(),positive=0
 assert.equal(tags.length,predictions.length)
 for(const [i,t] of tags.entries()){
    const hyp=predictions[i]
    const gt=t.truth
    const source=t.actors||gt.map(([kind,time])=>({kind,time}))
    assert.ok(t.duration>0&&Number.isFinite(t.duration))
    assert.ok(hyp.every(([k,time])=>each.includes(k)&&time>=0&&time<t.duration))
    seconds+=t.duration
    if(!gt.length){
       negative++
       negativeSec+=t.duration
       for(const [k] of hyp)calls[k]++
    }else positive++
    for(const a of source)group(a.family||names[a.kind]).events++
    const any=pair(gt.map(a=>a[1]).sort((a,b)=>a-b),hyp.map(a=>a[1]).sort((a,b)=>a-b),tol)
    all.push(any)
    const raw=each.map(k=>{
       const y=gt.filter(a=>a[0]===k).map(a=>a[1]).sort((a,b)=>a-b)
       const p=hyp.filter(a=>a[0]===k).map(a=>a[1]).sort((a,b)=>a-b)
       const r=pair(y,p,tol)
       const matched=new Set(r.matches.map(t=>t.j))
       if(y.length){
         const row=group(names[k])
         row.hits[k]+=matched.size
         row.misses+=y.length-matched.size
       }
       for(const [j,time] of p.entries())if(!matched.has(j)){
          let closest='unattributed',dt=.05+1e-7
          for(const a of source){
            const d=Math.abs(a.time-time)
            if(d<dt){closest=a.family||names[a.kind];dt=d}
          }
          group(closest).wrong[k]++
       }
       by[k].push(r)
       return [r.reference,r.detected,r.matches.length]
    })
    trial.push(raw)
 }
 const per=by.map(g=>report(pool(g)))
 const total=report(pool(by.flat()))
 const wrong=Object.values(confusion).reduce((s,c)=>s+c.wrong.reduce((x,y)=>x+y,0),0)
 assert.equal(total.extra,wrong)
 const sum=calls.reduce((a,b)=>a+b,0)
 const body={trials:tags.length,seconds,positive,per,total,macro:mean(per.map(t=>t.f1??0)),any:report(pool(all)),
             extraPerMinute:seconds?60*total.extra/seconds:null,
             missing:{trials:negative,seconds:negativeSec,count:sum,byClass:calls,rate:negativeSec?60*sum/negativeSec:null}}
 return {body,confusion,trial}
}

export function slices(tags,rows,methods){
 const parts={all:()=>true,single:t=>t.actors?.length===1&&t.truth.length===1,
     positive:t=>t.truth.length>0,overlap:t=>t.actors?.length>1&&t.truth.length,
     multi:t=>t.truth.length>1,masked:t=>t.mode==='masked'||t.mode==='quiet',
     melodic:t=>t.truth.length&&t.actors?.some(q=>q.kind>=3),negative:t=>!t.truth.length}
 const kits=new Set(tags.map(t=>t.kit).filter(Boolean))
 for(const kit of kits)parts[kit]=t=>t.kit===kit
 for(const name of new Set(tags.map(t=>t.mode).filter(Boolean)))parts['mode-'+name]=t=>t.mode===name
 const result={}
 for(const id of methods){
    const controls={}
    const pred=rows.map(r=>r[id])
    for(const [part,fn] of Object.entries(parts)){
       const indices=tags.map((t,i)=>fn(t)?i:-1).filter(t=>t>=0)
       if(!indices.length)continue
       const values=events(indices.map(i=>tags[i]),indices.map(i=>pred[i]))
       controls[part]=part==='all'?values:values.body
    }
    controls.strict=events(tags,pred,.025).body
    result[id]=controls
 }
 return result
}
export function line(section,key,r){
 const v=r.all.body
 const percent=z=>z==null?'—':(100*z).toFixed(2)
 console.log(section,key,...[v.total.precision,v.total.recall,v.total.f1,v.macro,r.strict.total.f1].map(percent),
             v.total.extra,v.missing.count,v.missing.rate?.toFixed(2))
}

export function paired(y,x,count=5000){
 // Cluster over full trials, not hits. Resample the identical trial index for x and y.
 let seed=7717
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const collect=z=>z.map(t=>t.reduce(([q,h],[ref,p,hit])=>[q+ref+p,h+hit],[0,0]))
 const a=collect(x),b=collect(y)
 assert.equal(a.length,b.length)
 const delta=[]
 for(let i=0;i<count;i++){
    let A=0,B=0,a0=0,b0=0
    for(let n=0;n<a.length;n++){
       const t=Math.floor(rand()*a.length)
       A+=a[t][0];B+=b[t][0];a0+=a[t][1];b0+=b[t][1]
    }
    if(A&&B)delta.push(2*b0/B-2*a0/A)
 }
 delta.sort((u,v)=>u-v)
 return [.025,.975].map(t=>delta[Math.floor(t*delta.length)]??null)
}
