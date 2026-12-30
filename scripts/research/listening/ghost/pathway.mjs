/** Trace every controlled weak snare through all stages. Read only the
 * development material. Re-establish the actual classifier and event calls
 * before touching labels. A ghost can lose a close onset to a full snare.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {seal,unseal,sha} from '../inputs.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {pair,quantile} from '../metrics.mjs'
import {players} from '../quiet/replay.ts'
import {pack} from '../percussion/forecast.mjs'
import {both} from '../quiet/measures.mjs'
import {attachFair} from '../quiet/fair.ts'
import {attachCompact} from '../quiet/response.ts'

const [root,cache,out,extra]=process.argv.slice(2)
const get=k=>unseal(join(root,k+'.json'))
const obs=join(out,'signals.json')
const forecasts=unseal(obs)
const src=join(root,'features','stress-dev.json')
const bank=unseal(src)
assert.equal(bank.name,'stress-dev')
assert.equal(bank.fold,'validation')
assert.equal(forecasts.features,sha(file(src)))
assert.equal(forecasts.raw,bank.digest)
const raw=file(join(cache,'stress-dev.f32'))
assert.equal(sha(raw),bank.digest)
const x=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
const old=unseal(join(import.meta.dirname,'../percussion/DECISION.json'))
const reference=old.methods[old.primary]
const preview=get('wire-safe').choices['counterBody-i8-naturalstrict'].wire
const reader=players({candidate:preview,reference})
const inputs=bank.rows.map(({offset,n})=>Array.from({length:n},(_,i)=>{
 const s=362*(i+offset)
 return {frame:x[s],values:x.subarray(s+1,s+362)}
}))
const decoded={},models={}
for(const [id,q] of Object.entries(forecasts.models)){
 const [wire,key]=q.source?.split('/')??[]
 const d=wire?get(wire).choices[key]:null
 const expected=wire?get(wire+'-predictions').results['stress-dev'][key]:null
 const detector=wire?attachFair(d.wire):null
 if(id==='preview')assert.deepEqual(attachCompact(preview).cuts,detector.cuts)
 assert.deepEqual(q.cuts,detector?.cuts??reference.cuts)
 const events={},scores={}
 let max=0
 for(const [precision,[name,h]] of Object.entries(q.raw)){
    const bytes=file(join(extra,name))
    assert.equal(sha(bytes),h)
    const p=new Float64Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/8)
    assert.equal(p.length,x.length/362*3)
    scores[precision]=p
    events[precision]=bank.rows.map(({offset,n,duration},i)=>{
       const c=inputs[i]
       let j=offset
       const hits=pack(classify(c,duration,()=>{const h=3*j++;return [p[h],p[h+1],p[h+2]]},q.cuts))
       assert.equal(j,offset+n)
       if(precision==='i8'){
          let a=3*offset
          function check(v){for(const z of v)max=Math.max(max,Math.abs(z-p[a++]))}
          const actual=detector?detector.infer(c,duration,check):reader.predict('reference',c,duration,check)
          assert.equal(a,3*(offset+n))
          assert.deepEqual(pack(actual),hits)
          if(expected)assert.deepEqual(hits,expected[i])
       }
       return hits
    })
 }
 assert(max<1e-7)
 decoded[id]=scores
 models[id]={max,events}
}
const frozen=join(out,'classified.json')
seal(frozen,{source:sha(file(obs)),models})
assert.deepEqual(unseal(frozen).models,models)

const target=join(root,'features','stress-dev-target.json')
const truth=unseal(target)
assert.equal(truth.source,forecasts.features)
assert.equal(truth.fold,'validation')
const tags=truth.labels.map((r,i)=>{
  assert.equal(r.seed,bank.rows[i].seed)
  return {...r,duration:bank.rows[i].duration}
})
const tol=.0500001
const counts={},details=[]
for(const [i,t] of tags.entries()){
    if(!t.truth.length)continue
    const c=inputs[i],offset=bank.rows[i].offset
    const sn=t.actors.filter(a=>a.kind===1).sort((a,b)=>a.time-b.time)
    const at=sn.map(g=>g.time)
    const matches={}
    for(const [id,q] of Object.entries(models)){
      matches[id]={}
      for(const [pr,list] of Object.entries(q.events)){
        const detected=list[i].filter(h=>h[0]===1).map(z=>z[1])
        const assigned=new Map(pair(at,detected,.05).matches.map(m=>[m.i,m]))
        matches[id][pr]={assigned,detected}
      }
    }
    for(const [j,g] of sn.entries()){
        if(!g.weak)continue
        const elapsed=t=>Math.abs(g.time-t)
        const cue=c.map((v,k)=>({k:k+offset,t:v.frame/200,x:v.values})).filter(v=>elapsed(v.t)<=tol)
        const valid=cue.filter(v=>v.x.length===361&&v.x.every(Number.isFinite)&&v.x.some(x=>x!==0))
        const near=valid.filter(v=>elapsed(v.t)<.023)
        const mask=[0,1,2,3].map(h=>t.actors.some(a=>a!==g&&Math.min(3,a.kind)===h&&elapsed(a.time)<=tol))
        const row={trial:i,index:j,at:g.time,level:g.level,mask,phase:mask[0]?'kick':mask[2]?'cymbals':mask[3]?'pitched':'other',
            proposals:cue.length,valid:valid.length,short:near.length,
            nearest:valid.length?Math.min(...valid.map(v=>elapsed(v.t))):null,models:{}}
        for(const [id,r] of Object.entries(decoded)){
            const cut=forecasts.models[id].cuts[1]
            const m=matches[id]
            const result={}
            for(const [pr,values] of Object.entries(r)){
                let score=0,local=0,stamp=null,n=0
                for(const v of valid){
                   const p=values[3*v.k+1]
                   if(p>=cut)n++
                   if(p>score){score=p;stamp=v.t}
                   if(elapsed(v.t)<.023)local=Math.max(local,p)
                }
                const hit=m[pr].assigned.get(j)
                const kept=m[pr].detected.some(t=>elapsed(t)<=tol)
                const stage=hit?'hit':!cue.length?'noProposal':!valid.length?'noFeatures':
                   !n?score<.10?'under10':'belowCut':kept?'otherMatch':'suppressed'
                result[pr]={stage,score,local,stamp,above:n,error:hit?.error??null}
            }
            row.models[id]=result
        }
        details.push(row)
    }
}
assert.equal(details.length,684)
const total=fn=>details.filter(fn).length
const known={frozen:8,preview:19,latest:23,context:31,more:47,dense:25,cautious:14}
for(const [id,v] of Object.entries(models)){
 const scores=both(tags,v.events.i8)
 const group=counts[id]={threshold:forecasts.models[id].cuts[1],scores:{total:scores.body.total,
        recalls:scores.recalls,negative:scores.body.missing.count},byPrecision:{},slices:{}}
 const neg=group.scores.negative
 group.scores.positiveExtra=scores.body.total.detected-scores.body.total.hits-neg
 for(const pr of Object.keys(v.events)){
    const stages={}
    const rows=details.map(t=>t.models[id][pr])
    for(const {stage} of rows)stages[stage]=(stages[stage]??0)+1
    group.byPrecision[pr]={stages,above:rows.filter(t=>t.above).length,
      localAbove:rows.filter(t=>t.local>=group.threshold).length,median:quantile(rows.map(t=>t.score)),
      upperDecile:quantile(rows.map(t=>t.score),.9)}
 }
 const events=group.byPrecision.i8.stages
 assert.equal(events.hit,known[id])
 const ok=(q,p)=>q.models[id][p].stage==='hit'
 group.loss=total(q=>ok(q,'f32')&&!ok(q,'i8'))
 group.gain=total(q=>!ok(q,'f32')&&ok(q,'i8'))
 group.transfers=total(q=>q.models[id].f32.above>0&&q.models[id].i8.above===0)
 for(const label of ['kick','cymbals','pitched','other']){
    group.slices[label]=[total(q=>q.phase===label&&ok(q,'i8')),total(q=>q.phase===label)]
 }
 console.log(id,neg,group.scores.positiveExtra,'float',group.byPrecision.f32.stages.hit,'quantized',JSON.stringify(events),
     'lost/gained',group.loss,group.gain,'local',group.byPrecision.i8.localAbove)
}
const opportunity={total:details.length,close:total(t=>!!t.short),covered:total(t=>!!t.proposals),valid:total(t=>!!t.valid),
 withKick:total(t=>t.mask[0]),withCymbals:total(t=>t.mask[2]),withMelodic:total(t=>t.mask[3]),
 withFullSnare:total(t=>t.mask[1])}
console.log(opportunity)
seal(join(out,'audit.json'),{observed:sha(file(frozen)),source:sha(file(obs)),script:sha(file(new URL(import.meta.url))),
 labels:sha(file(target)),opportunity,counts,details})
