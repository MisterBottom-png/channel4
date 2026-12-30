/** Selection on the existing validation fold ONLY. Inputs to the
 * cutoff sweep are sealed first. Use the same weights across decoders. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {seal,unseal,sha} from './inputs.mjs'
import {vector} from './edges-input.mjs'
import {pair,quantile} from './metrics.mjs'
import {classReport} from './form-measures.mjs'
import {recoverBorders} from '../../../src/music/form-peaks.ts'
import {functions} from '../../../src/music/form-context.ts'
import {proposals} from '../../../src/music/form-model.ts'

export function score(rows,truth){
 const choices=[]
 const total=truth.reduce((s,t)=>s+t.starts.length,0)
 const base=rows.map(({p,roles,sets})=>({p:vector(p),r:vector(roles),sets}))
 function measure(key,get,cut=0){
   let count=0,s=0,b=0,macro=0
   for(let i=0;i<rows.length;i++){
     const {p,r,sets}=base[i],q=get(p,r,sets,cut),ref=truth[i].starts
     const hits=pair(ref,q,.5).matches.length
     count+=q.length;s+=hits;b+=pair(ref,q,3).matches.length;macro+=2*hits/Math.max(1,q.length+ref.length)
   }
   const strict=2*s/(count+total),broad=2*b/(count+total),p=s/Math.max(1,count),r=s/total
   choices.push({key,cut,total,count,s,b,p,r,strict,broad,macro:macro/rows.length,objective:.66*strict+.34*broad})
 }
 for(const key of Object.keys(rows[0].sets))measure(key,(_p,_r,sets)=>sets[key])
 for(let i=500;i<=950;i+=12.5){
   measure('plain',(p,r,s,t)=>proposals(p,t),i/1000)
   measure('context',(p,r,s,t)=>recoverBorders(p,r,t),i/1000)
 }
 const eligible=choices.filter(x=>x.broad>=.65416&&(x.count<=1300||x.p>566/1084)&&x.cut)
    .sort((a,b)=>b.objective-a.objective||b.p-a.p)
 const matrix=functions.map(()=>functions.map(()=>0))
 for(const [i,t] of truth.entries()){
   const {r,p}=base[i]
   for(const seg of t.pieces){
     const idx=functions.indexOf(seg.role)
     if(idx<0)continue
     for(let j=Math.ceil(seg.start*4);j<Math.min(p.length,Math.ceil((seg.end||p.length/4)*4));j++){
       let arg=0
       for(let h=1;h<7;h++)if(r[j*7+h]>r[j*7+arg])arg=h
       matrix[idx][arg]++
     }
   }
 }
 return {choices,best:eligible[0],plain:eligible.find(x=>x.key==='plain'),context:eligible.find(x=>x.key==='context'),role:classReport(matrix,functions)}
}
if(import.meta.main){
 const [base,src,dest]=process.argv.slice(2)
 const material=unseal(src)
 assert.equal(material.group,'dev')
 const truth=unseal(join(base,'dev-ref.json'))
 assert.equal(truth.length,119)
 assert.equal(material.rows.length,truth.length)
 material.rows.forEach((v,i)=>assert.equal(v.hash,truth[i].hash))
 const metrics=score(material.rows,truth)
 const ms=material.rows[0].ms.map((_,j)=>quantile(material.rows.map(r=>r.ms[j])))
 const show=x=>x&&console.log(x.key,x.cut,x.s,x.count,...[x.p,x.r,x.strict,x.broad,x.macro,x.objective].map(v=>v.toFixed(5)))
 for(const m of metrics.choices.filter(x=>!x.cut))show(m)
 show(metrics.plain);show(metrics.context)
 console.log(material.size,metrics.role.macro,metrics.role.agreement,ms)
 seal(dest,{script:sha(file('scripts/research/listening/hierarchy-choice.mjs')),source:sha(file(src)),input:material.base,ms,
    ref:sha(file(join(base,'dev-ref.json'))),model:material.model,...metrics})
}
