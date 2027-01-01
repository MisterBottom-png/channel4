/** Always assign the entire snare track before selecting the weak notes.
 * A quiet target gets no removal credit if there was already an unmatched
 * snare near that target on the paired background. */
import assert from 'node:assert/strict'
import {align} from '../triple/capacity.mjs'
import {random} from '../controls.mjs'

export function index(tags,calls,tol){
 assert.equal(tags.length,calls.length)
 return tags.map(({truth},i)=>align(truth,calls[i],tol))
}
function control(key,tags,i,actor){
 const t=tags[i]
 let condition,other
 if(key==='stress-dev'){
   assert.equal(t.base,tags[i-1].base)
   // Its original twin removes ALL drums. Use the extra muted pass instead.
   return {condition:t.mode}
 }
 if(key==='wire-dev'){
   assert.equal(actor.role,'direct')
   assert(['soft','scaled'].includes(t.intervention))
   other=i-(t.intervention==='soft'?1:2)
   assert.equal(tags[other].intervention,'absent')
   assert.equal(tags[other].digest,t.digest)
   condition=t.condition
 }else if(key==='contrast-dev'){
   assert(t.take&&t.target===1)
   other=i-1
   assert.equal(tags[other].take,false)
   condition=t.mode
 }else{
   assert(['add-dev','kit-dev'].includes(key))
   assert.equal(actor.time,t.added[1].time)
   assert.equal(actor.velocity,'low')
   other=i-2
   assert.equal(tags[other].mask,t.mask-2)
   assert.equal(tags[other].digest,t.digest)
   condition=({2:'alone',3:'kick',6:'cymbal',7:'both'})[t.mask]
   assert(condition)
 }
 assert.equal(tags[other].seed,t.seed)
 return {condition,other}
}
export function quiet(key,tags,all,tol,muted){
 const rows=[]
 for(const [i,t] of tags.entries()){
  const a=t.actors.filter(e=>e.kind===1).sort((a,b)=>a.time-b.time)
  for(const [arm,clips] of Object.entries(all))assert.deepEqual(a.map(e=>e.time),clips[i][1].ref,arm)
  for(const [j,g] of a.entries()){
   if(!g.weak)continue
   const {condition,other}=control(key,tags,i,g)
   const row={key,kind:t.intervention||'weak',group:t.seed,condition,clip:i+1,ordinal:j+1,control:other==null?'muted':other+1}
   for(const [arm,clips] of Object.entries(all)){
    const hit=+clips[i][1].found.has(j)
    const previous=other==null?muted[arm][i][1]:clips[other][1]
    const near=x=>Math.abs(x-g.time)<=tol+1e-7
    const before=+previous.wrong.some(near)
    row[arm]={hit,before,clean:hit*(1-before),strictClean:+(hit&&!previous.est.some(near))}
   }
   rows.push(row)
  }
 }
 return rows
}
export const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0)
export const pct=(n,d)=>d?+(100*n/d).toFixed(3):null
export function delta(rows,arm,ref,metric){
 const bySeed=new Map()
 let won=0,lost=0,both=0
 for(const r of rows){
   const d=r[arm][metric]-r[ref][metric]
   if(d>0)won++
   if(d<0)lost++
   if(r[arm][metric]&&r[ref][metric])both++
   if(!bySeed.has(r.group))bySeed.set(r.group,[0,0])
   const v=bySeed.get(r.group)
   v[0]+=d;v[1]++
 }
 const units=[...bySeed.values()],n=units.length
 assert(n>0)
 const rand=random(69749),values=new Float64Array(10000)
 for(let i=0;i<values.length;i++){
   let c=0,m=0
   for(let j=0;j<n;j++){
     const v=units[Math.floor(rand()*n)]
     c+=v[0];m+=v[1]
   }
   values[i]=c/m
 }
 values.sort()
 return [n,rows.length,both,won,lost,rows.length-both-won-lost,pct(won-lost,rows.length),pct(values[250],1),pct(values[9750],1)]
}
