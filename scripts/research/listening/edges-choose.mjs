import {unseal,seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {inflateRawSync} from 'node:zlib'
import {pair} from './metrics.mjs'
import {join} from 'node:path'
const [root,src,pred,dest]=process.argv.slice(2)
const {forecasts,activations}=unseal(pred)
assert.equal(activations,sha(file(src)))
const {rows,group}=unseal(src)
assert.equal(group,'dev')
const targets=unseal(join(root,'dev-ref.json'))
const refs=targets.map((r,i)=>{
 assert.equal(r.hash,rows[i].hash)
 return r.starts.filter(t=>t>0&&t<rows[i].seconds)
})
const meets=[]
const total=refs.flat().length
for(const [key,sets] of Object.entries(JSON.parse(inflateRawSync(Buffer.from(forecasts,'base64'))))){
 let n=0,s=0,w=0,macro=0
 const [opt,a,b]=key.split('_')
 for(const [i,p] of sets.entries()){
   const t=refs[i],h=pair(t,p,.5).matches.length
   n+=p.length;s+=h;w+=pair(t,p,3).matches.length;macro+=2*h/Math.max(1,p.length+t.length)
 }
 const strict=2*s/(n+total),broad=2*w/(n+total),accuracy=s/n
 meets.push({key,opt,threshold:+a,gap:+b,n,s,w,total,accuracy,strict,broad,macro:macro/refs.length,objective:.66*strict+.34*broad})
}
const base=meets.find(m=>m.key==='fixed_0.75_8')
assert.ok(base&&Math.abs(base.strict-.5317)<.0001)
const sorted=meets.filter(m=>m.broad+.01>=base.broad&&(m.n<=1.2*base.n||m.accuracy>base.accuracy)).sort((a,b)=>b.objective-a.objective)
const show=m=>console.log(m.key,m.n,...['strict','broad','macro','objective','accuracy'].map(k=>m[k].toFixed(5)))
show(base)
for(const name of new Set(sorted.map(s=>s.opt)))show(sorted.find(s=>s.opt===name))
for(const gap of [2,3.5,5,6.5,8,10,12]){const r=sorted.find(s=>s.gap===gap);if(r)show(r)}
seal(dest,{activation:activations,predictions:sha(file(pred)),reference:sha(file(join(root,'dev-ref.json'))),base,meets})
