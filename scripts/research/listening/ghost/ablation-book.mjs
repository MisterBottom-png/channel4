/** Collect development choices without access to any holdout predictions.
 * 61 standalone comparisons, shared-cutoff controls, paired settings,
 * negative outcomes, and the final operating curves. */
import {join} from 'node:path'
import {readFileSync as file,readdirSync as ls,writeFileSync as write,existsSync as exists} from 'node:fs'
import {strict as assert} from 'node:assert'
import {gzipSync} from 'node:zlib'
import {seal,unseal,sha} from '../inputs.mjs'
import {held} from './nomination.mjs'

const fileHash=p=>sha(file(p))
function short(row){
 return {ghost:row.ghost,wire:row.wire,empty:row.empty,extra:row.extra,dense:row.dense,denseExtra:row.excess,
    cuts:row.selected,settings:row.rule,neighborsPassing:row.robust,feasible:row.feasible,
    sets:Object.fromEntries(Object.entries(row.sets).map(([k,t])=>[k,t.counts]))}
}
function tips(data){return Object.fromEntries(Object.entries(data).map(([k,t])=>[k,short(t)]))}
function point(row,cut){
 const j=row.cuts.findIndex(x=>Math.abs(x-cut)<1.e-6)
 assert.ok(j>=0)
 const sets=Object.fromEntries(Object.entries(row.curves).map(([k,a])=>[k,a.map(v=>v[j])]))
 return {cut:row.cuts[j],ghost:row.ghost[j],wire:row.intervention[j],sets}
}
export function archive(root,key,curves){
 const {spec,lock}=held()
 const index={},single={},paired={},conditional={},residual={}
 function read(k){
    const path=join(root,k+'.json')
    index[k]=fileHash(path)
    return unseal(path)
 }
 const names=ls(root).filter(t=>t.endsWith('.json')&&exists(join(root,t+'.seal'))).map(t=>t.slice(0,-5)).sort()
 for(const name of names){
    if(name.endsWith('-i8-natural-75')){
       const rec=read(name)
       const tag=name.slice(0,-14)
       const prediction=tag+'-i8-observed'
       const log=read(prediction)
       assert.equal(rec.observed,index[prediction])
       const model=tag.endsWith('Adapt')?tag.slice(0,-5):tag
       const id=model+'-model'
       const fitting=names.includes(id)?read(id):null
       const config=fitting?.config
       single[tag]={code:rec.code,source:rec.observed,estimate:rec.estimate,mode:log.mode,config,
                    fit:fitting?index[id]:undefined,trace:fitting?.trace,curve:rec.curve,c60:point(rec,.60),
                    selected:tips(rec.results)}
    }else if(/^(per[1-4]|calib2|mean1|color[34]|focus1|fuse[12]|pairs[12]|projection1|risk1|reach[12]|m[012]|protect|soft[1234])-/.test(name)){
       if(/-(observed|scores|cal|renew|residual)$/.test(name))continue
       const rec=read(name)
       if(!rec.results||!rec.prediction)throw Error('Missing sealed experiment '+name)
       const prior=name+(names.includes(name+'-scores')?'-scores':'-observed')
       read(prior)
       assert.equal(rec.prediction,index[prior])
       paired[name]={source:index[prior],code:rec.code,estimate:rec.estimate||null,
           status:rec.estimate?'estimate':'two uncompressed networks, ineligible',
           selected:tips(rec.results)}
    }else if(/^mod[12]-/.test(name)&&!name.endsWith('-locked')){
       const rec=read(name)
       read(name+'-locked')
       assert.equal(index[name+'-locked'],rec.source)
       conditional[name]={estimate:rec.estimate,code:rec.code,source:rec.source,
           settings:Object.fromEntries(Object.entries(rec.results).map(([k,value])=>[k,tips(value.results)]))}
    }else if(name.startsWith('steady1-')&&!name.endsWith('-observed')){
       const rec=read(name)
       const raw=read(name+'-observed')
       assert.equal(index[name+'-observed'],rec.source)
       residual[name]={...rec,error:raw.error,cuts:raw.cut}
    }
 }
 assert.equal(Object.keys(single).length,61)
 assert.equal(Object.keys(residual).length,2)
 const sensit=read('twitch2')
 const runs=read('copy5/equal')
 const guard=read('copy5/equal-pitch')
 const cost=read(curves+'-scores'),source=read(curves)
 assert.equal(cost.source,index[curves])
 assert.equal(cost.lock,lock)
 assert.equal(source.lock,lock)
 const series={}
 for(let i=1;i<=9;i++){
    const name='transport'+i
    const a=read(name)
    const b=read(name+'-verified')
    assert.equal(b.source,index[name])
    series[name]=Object.fromEntries(Object.entries(b.results).map(([k,t])=>{
       const item=a.choices[k]
       assert.equal(t.flips,0)
       assert.equal(t.scores,394302)
       return [k,{max:t.max,flips:t.flips,scores:t.scores,bytes:item.bytes,binary:item.binary,
                  digest:item.digest,point:short(item.table)}]
    }))
 }
 const ladder=read('ladder')
 assert.equal(ladder.lock,lock)
 const summary={standalone:Object.keys(single).length,combinations:Object.keys(paired).length,
       conditional:Object.keys(conditional).length,proofs:Object.values(series).reduce((s,t)=>s+Object.keys(t).length,0)}
 const layout={panels:'Counts for kick, snare and cymbal. Each row gives true contacts, detections, matched at 50 ms, matched at 25 ms and calls on drumless trials.',
        hits:'All matches precede weak slicing. Extra in active equals detections minus matched minus drumless.',
        fields:'Ghost counts weak contacts in stress-dev. Wire counts both real-low and rescaled contacts in wire-dev. Dense is pooled F at 50 ms.',
        curves:'Per-family levels in matching order. Last point is each registered cutoff, never a new tuned threshold. Calibration is across proposals within 23 ms of the same family.',
        held:'Development only. Search settings with the same base or differing cutoffs are correlated trials. Only the single lock can be scored on reserved data.'}
 seal(join(root,key+'.json'),{layout,summary,lock,index,single,paired,conditional,residual,series,sensit,runs,guard,cost,ladder,
      wire:spec.payload})
 console.log(summary)
}
if(import.meta.main){
 const [op,root,key,dest]=process.argv.slice(2)
 if(op==='audit')archive(root,key,dest)
 else if(op==='export'){
    const a=unseal(join(root,key+'.json'))
    assert.equal(a.lock,held().lock)
    const s=JSON.stringify(a)+'\n'
    assert(!/\/workspace|\/tmp\/|\bfile:|data:audio|\.wav|\.mp3|\.ogg/.test(s))
    write(join(dest,'ghost-ablations.json.gz'),gzipSync(s,{level:9}),{flag:'wx'})
 }else throw Error('Expected audit or export')
}
