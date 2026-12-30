/** Paired uncertainty over performances. Never sample the eight
 * counterfactual observations as eight independent backgrounds. */
import {strict as assert} from 'node:assert'
import {random} from '../controls.mjs'
import {paired} from '../percussion/attacks.mjs'
import {wire,stress} from '../ghost/replicas.mjs'
export function interval(set,a,b){
 function cluster(trials){
    const block=a.extra?8:set===wire?3:set==='stress-fresh'||set===stress||set==='stress-dev'?2:1
    assert.equal(trials.length%block,0)
    return Array.from({length:trials.length/block},(_,i)=>trials.slice(i*block,(i+1)*block).flat())
 }
 const left=cluster(a.trial),right=cluster(b.trial)
 return {n:left.length,delta:paired(right,left)}
}
const columns=['minimum','kick','snare','cymbal','complete','same','cleanMinimum','cleanSnare','cleanCymbal','causal','guessKick','guessSnare','guessCymbal']
const ordered=q=>[...q.found,q.all,q.shared,...q.true,q.true.every(Boolean)?1:0,...q.back]
const picked=z=>[Math.min(z[0],z[1],z[2]),...z.slice(0,5),Math.min(z[5],z[6],z[7]),z[6],z[7],...z.slice(8)]
export function confidence(sets,draws=5000){
 const rng=random(2738137)
 const group=sets.map(([x,y])=>{
    assert.equal(x.length,y.length)
    return x.map((v,i)=>[ordered(v),ordered(y[i])])
 })
 const size=group.reduce((n,g)=>n+g.length,0)
 const collect=reuse=>{
    const a=Array(12).fill(0),b=a.slice()
    for(const g of group)for(let i=0;i<g.length;i++){
       const [p,q]=g[reuse?i:Math.floor(g.length*rng())]
       for(let j=0;j<a.length;j++){
          a[j]+=p[j];b[j]+=q[j]
       }
    }
    const l=picked(a),r=picked(b)
    return {l,r,delta:l.map((z,j)=>(r[j]-z)/size)}
 }
 const {l,r,delta}=collect(true)
 const values=Array.from({length:draws},()=>collect(false).delta)
 const intervals=Object.fromEntries(columns.map((k,j)=>{
    const seq=values.map(u=>u[j]).sort((a,b)=>a-b)
    const bounds=[.025,.975].map(t=>seq[Math.floor(t*draws)])
    return [k,{base:l[j],test:r[j],delta:delta[j],bounds}]
 }))
 return {size,draws,strata:group.map(g=>g.length),intervals}
}
