/** Diagnosis of operating-point sensitivity, NOT nested validation of
 * learned weights. The annotations for all 119 records have previously
 * informed checkpoints. Group all members of a known artist together. */
import {readFileSync as file} from 'node:fs'
import {inflateRawSync} from 'node:zlib'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {pair} from './metrics.mjs'
import {seal,sha,unseal} from './inputs.mjs'
const [base,refname,dest,...experiments]=process.argv.slice(2)
const {rows,group}=unseal(refname)
assert.equal(group,'dev')
const truth=unseal(join(base,'dev-ref.json'))
const groups=truth.map((t,i)=>{
 assert.equal(t.hash,rows[i].hash)
 return parseInt(sha('arc-study-2026/'+t.group).slice(0,8),16)%5
})
const total=truth.reduce((s,t)=>s+t.starts.length,0)
const methods={}
function counts(result,exclude,only=false){
 const v=result.reduce((a,t,i)=>{
   if(only?i===exclude:i!==exclude)for(let k=0;k<4;k++)a[k]+=t[k]
   return a
 },[0,0,0,0])
 return v
}
function stats([n,tp,w,m]){
 return {n,tp,w,m,p:tp/n,a:2*tp/(n+m),b:2*w/(n+m),score:2*(.66*tp+.34*w)/(n+m)}
}
let baseline
for(const path of experiments){
 const {forecasts,activations}=unseal(path)
 assert.equal(activations,sha(file(refname)))
 for(const [key,sets] of Object.entries(JSON.parse(inflateRawSync(Buffer.from(forecasts,'base64'))))){
   const folds=Array.from({length:5},()=>[0,0,0,0])
   for(const [i,p] of sets.entries()){
     const f=folds[groups[i]],ref=truth[i].starts
     f[0]+=p.length
     f[1]+=pair(ref,p,.5).matches.length
     f[2]+=pair(ref,p,3).matches.length
     f[3]+=ref.length
   }
   if(key==='fixed_0.75_8')baseline=folds
   const family=key.split('_')[0].replace(/[0-9]+$/,'')
   ;(methods[family]??=[]).push({key,folds})
 }
}
function select(items){
  const winners=[]
  for(let i=-1;i<5;i++){
    const control=stats(counts(baseline,i))
    const trials=items.map(d=>({...d,result:stats(counts(d.folds,i))})).filter(({result:v})=>
      v.b+.0100001>=control.b&&(v.n<=1.2*control.n||v.p>control.p)).sort((a,b)=>b.result.score-a.result.score)
    const pick=trials[0]??{key:'frozen',folds:baseline}
    winners.push({key:pick.key,result:stats(counts(pick.folds,i,i>=0)),counts:counts(pick.folds,i,true)})
  }
  const whole=winners.shift()
  const held=stats(counts(winners.map(t=>t.counts),-1))
  assert.equal(held.m,total)
  return {whole,held,winners}
}
const result=Object.fromEntries([...Object.entries(methods),['selection',Object.values(methods).flat()]].map(([k,v])=>[k,select(v)]))
for(const [k,v] of Object.entries(result))console.log(k,v.whole.key,
  ...[v.whole.result,v.held].flatMap(t=>[t.a,t.b,t.score].map(x=>(100*x).toFixed(2))))
seal(dest,{activations:sha(file(refname)),labels:sha(file(join(base,'dev-ref.json'))),inputs:experiments.map(p=>sha(file(p))),code:sha(file(new URL(import.meta.url))),result})
