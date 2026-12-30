/** Extra training stress and transfer diagnostics. Exposure to an isolated
 * attack after silence is too different from a continuous mixture. Here
 * nonmusical point processes excite the same **training-only** sources
 * at many levels. The validation process uses no training recordings.
 * No score, pitch sequence, grid or timing target drives the generator.
 */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {random} from '../controls.mjs'
import {seal,sha,unseal} from '../inputs.mjs'
import {instruments} from './mixes.mjs'
import {excitation} from './nuisances.mjs'
import {record,rate} from './capture.mjs'
const sets={'density-train':['train',81501,240],'density-check':['validation',83501,112]}
const tau=2*Math.PI
export function render(stock,seed,fold,block){
 const r=random(Math.imul(71261,seed)+2519)
 const range=(a,b)=>a+(b-a)*r()
 const choice=z=>z[Math.floor(r()*z.length)]
 const duration=range(3.9,6.35),n=Math.floor(rate*duration),x=new Float32Array(n)
 const group=block%7+3
 const condition=Math.floor(block/7)%4
 const quiet=condition<2
 const name=fold==='train'?choice(['rusty','unruly']):'gogodze'
 const kinds=Array.from({length:9},(_,k)=>stock.filter(t=>t.kind===k&&(k>=3||t.name===name)))
 const actors=[],truth=[]
 // Broadband background with random pole and a short, decorrelated echo.
 let y=0
 const hiss=range(.00004,.004),rho=range(.015,.57)
 for(let i=0;i<n;i++){
    y+=rho*(r()-.5-y)
    x[i]=hiss*y
 }
 function shock(kind,t,volume){
    const from=Math.round(rate*t),pitched=kind>=3
    const bank=kinds[kind]
    const recorded=bank.length&&(!pitched||r()>.33)
    const raw=recorded?choice(bank).x:excitation(kind,Math.floor(r()*1e8),fold)
    const high=2**range(-1.6,1.3),low=range(.33,1.85)
    const v=2**range(-.16,.16)
    const freq=range(2,9)/rate
    const vibrato=pitched&&r()<.4?range(.002,.016):0
    const impulse=pitched&&r()<.43?range(.001,.09):0
    const each=pitched?range(.68,1.32):1
    const trim=Math.min(n-from,Math.round(rate*1.1))
    const buffer=new Float32Array(trim)
    let cut=0,amp=0,pos=0,peak=0,c=0,s=0
    for(let i=0;i<trim&&pos<raw.length-1;i++){
        const j=Math.floor(pos)
        let a=raw[j]+(raw[j+1]-raw[j])*(pos-j)
        // Hammer collision, click or initial amplifier grit. The same
        // contact can be completely absent on other attacks of the source.
        if(impulse&&i<1440)a+=impulse*(r()*2-1)*Math.exp(-i*.002)
        cut+=.057*(a-cut)
        const f=low*cut+high*(a-cut)
        buffer[i]=f
        amp=Math.max(amp,Math.abs(f))
        c+=f*f
        if(i%240===239){peak=Math.max(c,peak);c=0}
        pos+=v*each*(1+vibrato*Math.sin(i*freq*tau))
    }
    assert.ok(amp>1e-8)
    const lev=volume/amp
    let edge=null
    for(let j=0;j<trim;j++){
       const a=buffer[j]
       x[from+j]+=lev*a
       s+=a*a
       if(j%240===239){
          if(edge===null&&s>=.075**2*peak)edge=j-239
          s=0
       }
    }
    const time=(from+(edge??0))/rate
    actors.push({kind,time,level:volume})
    if(!pitched)truth.push([kind,time])
 }
 const density=range(.103,.335)
 for(let t=range(.04,.31);t<duration-.24;){
    const k=group===9||r()<.22?Math.floor(range(3,9)):group
    const loud=range(.063,.53)
    shock(k,t,loud)
    if(r()<.37)shock(k,Math.max(0,t+range(-.014,.016)),loud*range(.27,1.3))
    t+=density*range(.28,1.77)
 }
 if(!quiet){
    for(let t=range(.05,.46);t<duration-.29;t+=range(.118,.52)){
       const k=Math.floor(range(0,3)),level=range(.072,.55)
       shock(k,t,level)
       if(r()<.38)shock((k+choice([1,2]))%3,t+range(-.009,.014),range(.2,1.22)*level)
    }
 }
 const wet=range(.008,.22),delay=Math.floor(range(174,2352))
 const drive=r()<.5?range(.74,2.1):0
 let peak=0
 for(let i=0;i<n;i++){
    const a=x[i]+wet*(x[i-delay]||0)
    x[i]=drive?Math.tanh(a*drive):a
    peak=Math.max(peak,Math.abs(x[i]))
 }
 assert.ok(peak>1e-6&&Number.isFinite(peak))
 for(let i=0;i<n;i++)x[i]*=.94/peak
 assert.ok(x.every(Number.isFinite))
 return {x,truth,actors,mode:(quiet?'negative-':'interference-')+group}
}
if(import.meta.main){
 const [root,set,task]=process.argv.slice(2)
 const [fold,from,n]=sets[set]
 const {bank,digest}=instruments(join(root,'stock'),fold)
 const source=Object.fromEntries(['density.mjs','nuisances.mjs','mixes.mjs','../controls.mjs'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
 const base=join(root,set)
 const inputs=task==='observations'
 const job=inputs?record(base,fold,source,{set,inventory:digest}):null
 const prepared=inputs?null:unseal(base+'.json')
 if(!inputs){
   assert.equal(task,'labels')
   assert.equal(prepared.links.inventory,digest)
   assert.deepEqual(prepared.source,source)
 }
 const labels=[]
 for(let i=0;i<n;i++){
    const seed=from+i
    const {x,...tag}=render(bank,seed,fold,i)
    if(job)job.take(x,seed)
    else{
       assert.equal(sha(x),prepared.rows[i].digest)
       labels.push({seed,...tag})
    }
 }
 if(job)job.done()
 else{
    seal(base+'-truth.json',{prior:sha(file(base+'.json')),proof:null,fold,labels})
    console.log(set,n,labels.reduce((s,t)=>s+t.truth.length,0),'reference events')
 }
}
