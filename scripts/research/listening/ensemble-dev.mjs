/** Structure blends, dev only. Keep the same path objective and spacing.
 * Forecast all thresholds in one pass, without loading labels. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {deflateRawSync} from 'node:zlib'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
import {graph,solveG} from './interval-trial.ts'
import {roster,vector} from './edges-input.mjs'
export function merge(a,b,f,scheme){
 assert.equal(a.hash,b.hash)
 const q=vector(b.p),s=vector(b.roles)
 const p=vector(a.p),r=vector(a.roles)
 const log=x=>Math.log((1e-6+x)/(1.000001-x))
 assert.equal(p.length,q.length)
 assert.equal(r.length,s.length)
 for(let i=0;i<p.length;i++){
   const arith=(1-f)*p[i]+f*q[i]
   p[i]=scheme==='log'?1/(1+Math.exp(-(log(p[i])*(1-f)+f*log(q[i])))):arith
 }
 for(let i=0;i<r.length;i++)r[i]=r[i]*(1-f)+s[i]*f
 return {p,r}
}
if(import.meta.main){
 const [root,base,src,dest,...others]=process.argv.slice(2)
 const {group,rows}=unseal(src)
 assert.equal(group,'dev')
 const baseline=unseal(join(base,'edges-dev.json')).rows
 const {records,descriptor,rate}=roster(root,base,group)
 const alternatives=others.map((name,i)=>{
    const path=join(base,name+'.json'),q=unseal(path)
    assert.equal(q.group,'dev')
    return {name,key:String.fromCharCode(65+i),source:sha(file(path)),rows:q.rows}
 })
 const variants=[['analog',.08],['coherent',.08]]
 const configurations={}
 function add(method,ratio,scheme){
    for(const [kind,coef] of variants){
      for(let j=54;j<=70;j++){
        const key=kind+'-'+method+scheme+Math.round(ratio*100)+'_'+j/80+'_8'
        configurations[key]={method,ratio,scheme,kind,coef,cut:j/80}
      }
    }
 }
 for(const v of alternatives){
   for(const scheme of ['mean','log'])for(const ratio of [.25,.5,.75])add(v.key,ratio,scheme)
 }
 add('control',0,'int')
 const forecasts={}
 for(const [i,row] of rows.entries()){
   const x=descriptor(records[i])
   assert.equal(sha(x),row.hash)
   assert.equal(row.hash,baseline[i].hash)
   const graphs={}
   for(const [key,c] of Object.entries(configurations)){
     const id=c.method+'/'+c.ratio+'/'+c.scheme
     if(!graphs[id]){
       const alt=c.method==='control'?row:alternatives.find(a=>a.key===c.method).rows[i]
       const {p,r}=merge(row,alt,c.ratio,c.scheme)
       graphs[id]=graph(p,r,x,rate)
     }
     ;(forecasts[key]??=[]).push(solveG(graphs[id],c.kind,c.cut,c.coef))
   }
   if(i%30===0)console.log(i)
 }
 forecasts['fixed_0.75_8']=baseline.map(b=>b.borders)
 seal(dest,{activations:sha(file(src)),script:sha(file(new URL(import.meta.url))),path:sha(file('scripts/research/listening/interval-trial.ts')),
    comparisons:alternatives.map(({name,key,source})=>({name,key,source})),configurations,
    forecasts:deflateRawSync(JSON.stringify(forecasts)).toString('base64')})
}
