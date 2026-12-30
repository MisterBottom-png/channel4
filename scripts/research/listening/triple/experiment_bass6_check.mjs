/** Diagnostic on frozen stress-development detections only. This ranks
 * actual decisions before calibration, without changing any predictions,
 * running a threshold search or substituting for full event metrics. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {pair} from '../metrics.mjs'
import {sha,unseal} from '../inputs.mjs'
import {paths,batch,development} from './feed.mjs'
import {make,quantize,draft} from './wire6.mjs'
import {classify} from '../../../../src/music/transients.ts'
import {pack} from '../percussion/forecast.mjs'
import {load} from './correction.ts'
import {cuts3} from './confirm6.mjs'
import {annotated} from './prior-dev.mjs'
import {measures} from './effect.mjs'
import {align} from './capacity.mjs'
import {perturb,vector,terse} from './validation6.mjs'

function read(root,cache){
 const key='stress-dev'
 const {raw,path,fold}=paths(root,cache,key)
 const meta=unseal(path+'.json')
 const targets=unseal(path+'-target.json')
 const prior=unseal(join(root,key+'-prior.json'))
 const z=unseal(join(root,key+'-vectors.json'))
 const m=unseal(join(root,key+'-low.json'))
 const source=sha(file(path+'.json'))
 assert.equal(fold,'validation')
 assert.equal(meta.name,key)
 for(const r of [meta,targets,z,m])assert.equal(r.fold,fold)
 for(const r of [targets,prior,z,m])assert.equal(r.source,source)
 assert.equal(prior.calls.length,targets.labels.length)
 function floats(path,digest,width){
    const b=file(path)
    assert.equal(sha(b),digest)
    assert.equal(b.length,4*meta.count*width)
    return new Float32Array(b.buffer,b.byteOffset,b.length/4)
 }
 const x=floats(raw,meta.digest,362)
 const vectors=floats(join(cache,key+'.vectors'),z.digest,192)
 const low=floats(join(cache,key+'.low'),m.digest,64)
 const calls=[]
 for(const [i,t] of targets.labels.entries()){
    const {offset,n,seed}=meta.rows[i]
    assert.equal(seed,t.seed)
    const kicks=a=>a.filter(([k])=>k===0).map(([,s])=>s).sort((a,b)=>a-b)
    const detected=kicks(prior.calls[i])
    const hit=new Set(pair(kicks(t.truth),detected,.05).matches.map(q=>q.j))
    for(const [j,time] of detected.entries()){
       let frame=offset
       while(frame<offset+n&&x[frame*362]/200<time)frame++
       assert(frame<offset+n&&x[frame*362]/200===time)
       const near=t.actors.filter(a=>Math.abs(a.time-time)<.0500001)
            .sort((a,b)=>Math.abs(a.time-time)-Math.abs(b.time-time))
       const bass=a=>a?.family==='bass'||(!a?.family&&a?.kind===5)
       if(!hit.has(j)&&!bass(near[0]))continue
       calls.push({hit:hit.has(j),bass:near.some(bass),empty:!t.truth.length,seed,
            actor:near[0]?.time,other:near.some(a=>a.kind===1||a.kind===2),
            at:k=>k<192?vectors[192*frame+k]:low[64*frame+k-192]})
    }
 }
 return calls
}

function verify(root,cache){
 const rows=read(root,cache)
 const hits=rows.filter(q=>q.hit),errors=rows.filter(q=>!q.hit)
 const paired=hits.filter(q=>q.bass)
 assert.equal(hits.length,437)
 assert.equal(errors.length,31)
 const distinct=f=>new Set(errors.map(f)).size
 console.log({hits:hits.length,withBass:paired.length,wrong:errors.length,
   empty:errors.filter(q=>q.empty).length,otherDrum:errors.filter(q=>q.other).length,
   backgrounds:distinct(q=>q.seed),actors:distinct(q=>q.seed+'/'+q.actor)})
 const upper=unseal(join(root,'dye_normal_high-head.json'))
 for(const bank of ['base','motion'])for(const kind of ['mean','protect','bass']){
    const name='bx6_'+bank+'_'+kind
    const model=unseal(join(root,name+'-head.json'))
    const raw=quantize(model)
    const cols=model.config.columns
    assert.equal(raw.length+cols.length,195)
    assert(cols.every(k=>k>=19&&k<(bank==='base'?192:256)))
    const zero=Array.from({length:3},()=>Array(7).fill(0))
    const exported=make(upper,model,zero)
    assert.equal(exported.bytes,10000)
    assert.equal(exported.binary,7434)
    // Independent reconstruction of the quantized low verifier.
    for(const q of rows){
       let score=raw.readFloatLE(172)
       for(let j=0;j<6;j++){
          let s=0
          for(let k=0;k<19;k++)s+=raw.readInt8(6*k+j)*q.at(cols[k])
          const value=Math.tanh(s*raw.readFloatLE(114+4*j)+raw.readFloatLE(138+4*j))
          score+=value*raw.readInt8(162+j)*raw.readFloatLE(168)
       }
       assert(Number.isFinite(score))
       q.score=score
    }
    const auc=group=>group.reduce((v,r)=>v+errors.reduce((u,t)=>
        u+(r.score===t.score ? .5 : +(r.score>t.score)),0),0)/(group.length*errors.length)
    const floor=Math.min(...hits.map(r=>r.score))
    console.log(name,auc(hits).toFixed(4),auc(paired).toFixed(4),
       errors.filter(q=>q.score<floor).length,'below every verified hit')
 }
}

/** Re-run the exported strict choice and check accumulated replacements
 * as well as net changes. All forecasts stay in process memory. */
function replay(root,cache){
 const read=name=>unseal(join(root,name+'.json'))
 const chosen=read('bx6-choice').chosen.allOverlaps
 const tables=chosen.banks.map(key=>read(key+'-strict').candidates)
 const {wire,bytes,digest}=draft(root,root,chosen)
 const detector=load(wire),cuts=cuts3(detector.cuts)
 const prior=read('prior-dev-results')
 const levels=[{},{},{}]
 const all=()=>({gained:0,lost:0,moved:0,added:0,removed:0,complete:0,same:0,causal:0})
 const delta={25:all(),50:all()}
 let total=0
 for(const [panel,key] of development.entries()){
    const b=batch(root,cache,key)
    const proof=read(key+'-low')
    const buf=file(join(cache,key+'.low'))
    assert.equal(proof.source,b.source)
    assert.equal(proof.digest,sha(buf))
    const low=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
    assert.equal(low.length,64*b.count)
    const events=[[],[],[]]
    for(const {list,row,read:view} of b.cases()){
       let pos=row.offset,j=0
       const memory=new Float64Array(3*row.n)
       const bottom=(frame,f,at)=>{
          assert.equal(frame,list[pos-row.offset].frame)
          f.set(low.subarray(64*pos,64*(pos+1)),at)
          pos++
       }
       const predicted=pack(detector.infer(list,row.duration,view,p=>{
          memory.set(p,j)
          j+=3
       },bottom))
       assert.equal(j,memory.length)
       total+=j
       for(const [i,t] of cuts.entries()){
          let start=0
          const output=pack(classify(list,row.duration,()=>memory.subarray(start,start+=3),t))
          if(i===1)assert.deepEqual(output,predicted)
          events[i].push(output)
       }
    }
    const priorCalls=read(key+'-prior')
    const {tags,target}=annotated(root,key,priorCalls)
    assert.equal(target,prior.sets[key].target)
    for(const [level,index] of [1,0,2].entries()){
       const t=measures(tags,events[index])
       levels[index][key]=terse(t)
       for(const k of [0,1,2]){
          const arm=tables[+(k>0)][k]
          const row=chosen.decision[k]
          assert.deepEqual(vector(t,k),arm.points[row][level][panel])
          if(level)continue
          const a=t.details[25],e=arm.strict[row][panel]
          assert.deepEqual([a.body.per[k].hits,a.body.missing.byClass[k],a.recalls.concurrent?.matched[k]??0,
             ...['matched','hallucination','clean'].map(key=>a.extra?.triple[key][k]??0)],
             [e[2],e[3],e[5],e[6],e[7],e[8]])
       }
       if(level)continue
       for(const d of [25,50]){
          const q=delta[d],score=t.details[d]
          for(const k of ['complete','same','causal'])q[k]+=score.extra?.triple[k]??0
          for(const [i,{truth}] of tags.entries()){
             const old=align(truth,priorCalls.calls[i],d/1000)[0]
             const now=align(truth,events[index][i],d/1000)[0]
             for(const [j,time] of now.found){
                if(!old.found.has(j))q.gained++
                else if(time!==old.found.get(j))q.moved++
             }
             for(const j of old.found.keys())if(!now.found.has(j))q.lost++
             const retained=pair(old.wrong,now.wrong,d/1000).matches.length
             q.added+=now.wrong.length-retained
             q.removed+=old.wrong.length-retained
          }
       }
    }
    console.log(key,b.count)
 }
 const checks=perturb(levels,prior.sets)
 const passed=checks.filter(q=>q.pass27).length,nominal=checks.filter(q=>q.passStrict).length
 assert.equal(passed,27)
 assert.equal(total,565821)
 console.log({digest,bytes,total,passed,nominal,bass:levels[1]['stress-dev'].bass,delta})
}
if(import.meta.main){
 const [root,cache,action]=process.argv.slice(2)
 if(action==='--replay')replay(root,cache)
 else verify(root,cache)
}
