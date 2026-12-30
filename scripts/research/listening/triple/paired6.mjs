/** Isolated evaluator. The deployed predictor receives PCM and one
 * quantized detector. The parallel audit replays the *unquantized*
 * correction on the same candidates and frozen base. None of the audit
 * weights or reference labels are needed for exported inference. */
import {strict as assert} from 'node:assert'
import {collectInput} from '../../../../src/music/tiles.ts'
import {classify} from '../../../../src/music/transients.ts'
import {patches,PATCH} from '../ghost/patch.ts'
import {attach} from '../ghost/duet.ts'
import {fields} from '../quiet/fields.ts'
import {pack} from '../percussion/forecast.mjs'
import {D,bands,local} from './bands.ts'
import {lowPitch} from './low-pitch.ts'
import {colour} from './colour.ts'
import {covered} from './preserve.ts'
import {load,envelope,supported} from './correction.ts'

function dense(x,[w,b]){
 const values=b.slice()
 assert.equal(x.length,w.length)
 for(let i=0;i<x.length;i++)
    for(let j=0;j<b.length;j++)values[j]+=w[i][j]*x[i]
 return values
}
function score(head,f){
 return dense(dense(head.config.columns.map(j=>f[j]),head.float[0]).map(Math.tanh),head.float[1])
}
export function rawScore(list,read,prior,audit,low,cuts){
 const {models,point,timing,upperOnly}=audit
 const guard=timing?covered(list,prior,cuts,timing,upperOnly):null
 const out=prior.slice(),mix=read()
 const f=new Float32Array(256),p=new Float32Array(PATCH)
 const ctx=local(list,prior),band=bands(),hue=colour()
 for(let j=0;j<list.length;j++){
    const {frame,values}=list[j]
    mix.write(frame,p)
    band(p,values,f);ctx(j,f)
    for(const net of models){
       if(!net)continue
       const c=net.config
       if(c.columns.some(x=>x>=D)){
          if(c.colour)hue(p,f,D)
          else if(c.lowPitch)low(frame,f,D)
          else envelope(values,f)
       }
       const y=score(net,f)
       for(const [a,k] of c.outputs.entries()){
          const [high,up,lo,down,gate,rate,both]=point[k]
          const v=prior[3*j+k]
          const odds=Math.max(-14,Math.min(14,Math.log((v+1e-8)/(1-v+1e-8))))
          const pass=supported(prior,3*j,k,f,gate)
          const z=y[a]+Math.fround(c.skip)*odds-rate*odds
          const change=(pass&&!guard?.[3*j+k]?up*Math.max(0,z-high):0)+((pass||!both)?down*Math.min(0,z-lo):0)
          if(change)out[3*j+k]=1/(1+Math.exp(-(odds+Math.max(-5.5,Math.min(5.5,change)))))
       }
    }
 }
 return out
}
export function auditModel(row,bass,main){
 const use=row.binary>7239
 return {point:row.choice.point,timing:row.choice.timing??0,upperOnly:!!row.choice.upperOnly&&use,
    models:[use?bass:null,main].map(a=>a&&({config:a.config,float:a.float}))}
}
export function compare({reference,wire,audit}){
 const base=attach(reference),test=load(wire)
 const cuts=base.cuts
 assert.equal(audit.timing,test.timing);assert.equal(audit.upperOnly,test.upperOnly)
 assert.deepEqual(cuts,test.cuts)
 function measure(list,duration,read,view){
    const n=list.length
    const values={}
    const outcome={}
    for(const [name,model] of [['base',base],['test',test]]){
       let j=0
       const scores=values[name]=new Float64Array(3*n)
       outcome[name]=pack(model.infer(list,duration,read,p=>{
          scores.set(p,j);j+=3
       },test.pitchBank&&name==='test'?view():undefined))
       assert.equal(j,scores.length)
    }
    const a=values.float=rawScore(list,read,values.base,audit,test.pitchBank?view():undefined,cuts)
    let offset=0
    outcome.float=pack(classify(list,duration,()=>a.subarray(offset,offset+=3),cuts))
    assert.equal(offset,a.length)
    // Write only the clock and probabilities. Never persist patches or PCM.
    const trace=new Float64Array(n*10)
    for(let j=0;j<n;j++){
       trace[10*j]=list[j].frame
       for(const [i,key] of ['base','float','test'].entries()){
          for(let k=0;k<3;k++){
             const v=values[key][3*j+k]
             assert.ok(Number.isFinite(v)&&v>=0&&v<=1)
             trace[10*j+1+3*i+k]=v
          }
       }
    }
    return {duration,n,outcome,trace}
 }
 function detect(x){
    const {pcm,air}=collectInput(x)
    return measure(fields(pcm,12000,air),pcm.length/12000,()=>patches(x),()=>lowPitch(pcm))
 }
 return {cuts,measure,detect}
}
