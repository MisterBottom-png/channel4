/** Blinded structural transfer. Only descriptors and the roster are
 * opened here. No annotation directory and no audio are needed. */
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {sha,seal,unseal,bytes} from './inputs.mjs'
import {pack} from './pack-form.mjs'
import {descriptorSteps} from '../../../src/music/form-input.ts'
import {predict,extended,functions,segmentEvidence} from '../../../src/music/form-context.ts'
import {run} from '../../../src/music/pass.ts'
import {recurrence,harmonicBorders} from '../../../src/music/recurrence.ts'
import {probabilities,proposals} from '../../../src/music/form-model.ts'
import legacy from '../../../src/music/boundary.json' with {type:'json'}
import {identifyReturns} from '../../../src/music/motif.ts'

const [root,folds,group,dest,...models]=process.argv.slice(2)
assert.ok(['dev','test','jazz'].includes(group)&&models.length)
const jazz=group==='jazz',rate=44100/2048,offset=jazz?8192/44100:0
const records=jazz?ls(join(root,'jaah','features')).filter(s=>s.endsWith('.csv.gz')).sort().map((name,i)=>({name,id:'J'+(i+1)})):
 unseal(join(folds,group+'.json'))
function descriptor(r){
 if(!jazz){
  const a=new Float32Array(bytes(join(root,'structure/compact',r.hash+'.f32')))
  assert.equal(sha(a),r.hash)
  return a
 }
 const matrix=gunzipSync(file(join(root,'jaah','features',r.name))).toString().trim().split(/\r?\n/)
 const a=new Float32Array(matrix.length*12)
 matrix.forEach((v,i)=>a.set(v.split(',').slice(1).map(Number),i*12))
 return a
}
const start=performance.now()
const checkpoints=Object.fromEntries(models.map(name=>[name,pack(join(folds,name))]))
const setupMs=performance.now()-start
const model=Object.fromEntries(models.map(name=>[name,checkpoints[name].metadata]))
const rows=[]
function describe(prediction,source,seconds){
 const {borders,roles}=prediction
 const chapters=[0,...borders].map((start,i)=>({start,end:borders[i]??seconds,origin:'section'}))
 const links=identifyReturns({profile:source,hz:rate,duration:seconds},chapters)
 const series=[],families=[],aware=[]
 const returning=new Set()
 const profiles=chapters.map(({start,end},i)=>{
  const x=new Float64Array(12)
  for(let f=Math.round(start*rate);f<Math.round(end*rate);f++)
   for(let j=0;j<12;j++)x[j]+=source[12*f+j]
  const axis=x.reduce((s,n)=>s+n,0)/12
  const p=x.map(y=>y-axis)
  const norm=Math.hypot(...p)
  return p.map(v=>v/(norm+1e-8))
 })
 for(const [i,s] of chapters.entries()){
  const link=links.find(l=>s.start===l.start&&l.support>=.58)
  const id=link?chapters.findIndex(c=>c.start===link.prior):i
  families.push(id<i?families[id]:i)
  if(id<i){returning.add(i);returning.add(id)}
  // Mean harmonic colour. This control uses neither temporal order nor
  // a pitch shift. Used only for a recurrence/role comparison.
  const similar=profiles.findIndex((a,k)=>k<i&&a.reduce((t,v,j)=>t+v*profiles[i][j],0)>.79)
  aware.push(similar<0?i:aware[similar])
 }
 for(const [i,s] of chapters.entries()){
  const {name,strength,margin}=segmentEvidence(roles,s.start,s.end)
  const steady=returning.has(i)
  // Class abstention is a separate measurement from an obligate choice.
  const accepted=strength>=.38&&margin>=.11&&(name!=='intro'||s.start<20)&&
   (name!=='outro'||seconds-s.end<18)&&(name!=='chorus'||steady)
  const rule=i===0?'intro':i===chapters.length-1?'outro':aware.filter(x=>x===aware[i]).length>1&&i>1?'chorus':'verse'
  series.push({start:s.start,end:s.end,family:families[i],plain:aware[i],role:roles?name:'unknown',
   accept:accepted?name:'unknown',strength,margin,rule})
 }
 const frame=[]
 if(roles)for(let i=0;i<roles.length;i+=functions.length){
  let j=0
  for(let k=1;k<functions.length;k++)if(roles[i+k]>roles[i+j])j=k
  frame.push(j)
 }
 return {series,frame,linkCount:links.length}
}
for(const [i,r] of records.entries()){
 const x=descriptor(r)
 const seconds=x.length/(12*rate)
 const t0=performance.now()
 const base=recurrence(x,rate)
 const t1=performance.now()
 const {features,extra}=run(descriptorSteps(x,rate,true)),full=extended(features,extra)
 const t2=performance.now()
 const classic=probabilities(legacy,features)
 const sets={local:harmonicBorders(base,true),recurring:harmonicBorders(base),legacy:proposals(classic,legacy.threshold)}
 const ms={recurrence:t1-t0,features:t2-t1,legacy:performance.now()-t2}
 const labels={},deviation={}
 for(const [name,bundle] of Object.entries(checkpoints)){
  const {fp32,fp16}=bundle
  const input=fp32.width===41?features:full
  const startA=performance.now()
  const ref=predict(fp32,input)
  const startB=performance.now()
  const result=predict(fp16,input)
  const end=performance.now()
  ms[name]=[startB-startA,end-startB]
  sets[name+'_fp32']=ref.borders
  sets[name]=result.borders
  sets[name+'_vote']=proposals(result.p.map((p,j)=>.8*p+.2*classic[j]),.8*fp16.threshold+.2*legacy.threshold)
  const errors=result.p.map((v,j)=>Math.abs(v-ref.p[j]))
  let roleFlips=0
  if(result.roles){
    const refFrame=describe(ref,x,seconds).frame
    const details=describe(result,x,seconds)
    labels[name]=details
    roleFlips=details.frame.filter((v,j)=>v!==refFrame[j]).length
  }
  deviation[name]={maximum:Math.max(...errors),sum:errors.reduce((a,b)=>a+b,0),n:errors.length,roleFlips,
    removed:ref.borders.filter(t=>!result.borders.includes(t)).length,added:result.borders.filter(t=>!ref.borders.includes(t)).length}
 }
 rows.push({id:r.id,hash:sha(x),seconds,ms,sets,labels,deviation})
 if(i%20===0)console.log(group,i,Math.round(performance.now()-start))
}
const code={}
for(const path of ['scripts/research/listening/form-predict.mjs','scripts/research/listening/pack-form.mjs',
 ...['form-input','form-model','form-context','recurrence','motif','integrity'].map(p=>'src/music/'+p+'.ts'),'src/music/boundary.json'])
 code[path]=sha(file(path))
seal(dest,{group,rate,offset,code,model,setupMs,labels:functions,rows})
console.log('Sealed',group,rows.length)
