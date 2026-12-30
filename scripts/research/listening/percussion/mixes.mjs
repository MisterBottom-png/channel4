/** Random single-event laboratory mixtures, never a rhythm, pitch
 * sequence or excerpt. Keep the rendering variables away from the head.
 * The file seen by the learned recognizer contains no source features. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,unseal} from '../inputs.mjs'
import {random} from '../controls.mjs'
import {record,rate} from './capture.mjs'
const source=()=>Object.fromEntries(['./mixes.mjs','./nuisances.mjs','./banks.json','../controls.mjs'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
import {excitation} from './nuisances.mjs'

const families=['kick','snare','cymbals','piano','guitar','bass','plucked','synth','mallet']
const percussion={train:['rusty','unruly'],validation:['gogodze'],blind:['virtuosity','free','sonic']}
const grid={
 'room-train':['train',51001,1800,'room'],
 'dry-train':['train',51001,1800,'dry'],
 'solo-train':['train',51001,1800,'solo'],
 'silent-train':['train',55001,720,'silent'],
 'calibrate':['validation',61001,300,'validation'],
 'select':['validation',62001,540,'validation'],
 'hidden':['blind',71001,1080,'blind']
}
const tau=2*Math.PI
const modes=['alone','duet','alone','mix','couple','solo-negative','quiet','masked','tail','triple',
             'solo-negative','mixed-negative','solo-negative','mixed-negative','solo-negative']
export function design(set){
 const [fold,start,n,style]=grid[set]
 return {fold,style,start,seeds:Array.from({length:n},(_,i)=>start+i),source:source()}
}
export function instruments(root,fold){
 const index=join(root,'inventory.json'),{rows}=unseal(index)
 const bank=[]
 for(const t of rows){
   if(t.fold!==fold)continue
   const raw=file(join(root,t.key+'.f32'))
   assert.equal(sha(raw),t.key)
   const kind=families.indexOf(t.kind)
   assert.ok(kind>=0)
   bank.push({name:t.bank,kind,x:new Float32Array(new Uint8Array(raw).buffer),id:t.blob})
 }
 for(const name of percussion[fold]){
   for(let k=0;k<3;k++)assert.ok(bank.some(q=>q.name===name&&q.kind===k))
 }
 return {bank,digest:sha(file(index))}
}

function paint(v,from,pitch,level,length,fx){
  const n=Math.min(length-from,Math.floor((v.length-1)/pitch))
  const b=new Float32Array(n)
  let lo=0,top=0,peak=0,follow=0
  for(let i=0;i<n;i++){
     const j=i*pitch,q=Math.floor(j)
     let a=v[q]+(j-q)*(v[q+1]-v[q])
     if(fx){
       lo+=fx.rc*(a-lo);top+=fx.high*(a-top)
       a=lo*fx.low+(top-lo)+(a-top)*fx.air
       follow+=(Math.abs(a)-follow)*(Math.abs(a)>follow?.022:.0005)
       a/=1+fx.compress*follow
       if(fx.drive)a=Math.tanh(fx.drive*a)
       a+=fx.reflection*((b[i-fx.l0]||0)-.66*(b[i-fx.l1]||0)+.41*(b[i-fx.l2]||0))
     }
     peak=Math.max(peak,Math.abs(a))
     b[i]=a
  }
  assert.ok(peak>.00001)
  let max=0
  for(let j=0;j+240<=n;j+=240){
    let u=0
    for(let i=j;i<j+240;i++)u+=b[i]*b[i]
    if(u>max)max=u
  }
  let edge=0
  for(let j=0;j+240<=n;j+=240){
    let u=0
    for(let i=j;i<j+240;i++)u+=b[i]*b[i]
    if(u>=max*.075**2){edge=j;break}
  }
  const scale=level/peak
  for(let i=0;i<n;i++)b[i]*=scale
  return {b,time:(from+edge)/rate}
}
export function mix(set,seed,bank){
  const [fold,start,count,style]=grid[set],j=seed-start
  assert.ok(j>=0&&j<count)
  const randomize=random(Math.imul(seed,1574833)+32119)
  const range=(a,b)=>a+(b-a)*randomize()
  const pick=a=>a[Math.floor(randomize()*a.length)]
  // The same trial identities can be replayed dry and without interference.
  const length=Math.floor(rate*range(1.78,3.11)),x=new Float32Array(length)
  const kit=percussion[fold][Math.floor(j/15)%percussion[fold].length]
  const mode=style==='silent'?(j%2?'mixed-negative':'solo-negative'):modes[j%15]
  const negative=mode.endsWith('negative')
  const k=Math.floor(range(0,3)),second=(k+pick([1,2]))%3
  const hits=negative?[]:mode==='triple'?[k,second,3-k-second]:
    mode==='duet'||mode==='couple'||mode==='masked'?[k,second]:[k]
  const at=Math.floor(rate*range(.34,Math.min(length/rate-.65,1.31)))
  const level=range(.12,.79)
  const descriptors=[]
  function plan(kind,lag,amplitude){
    const choices=bank.filter(t=>t.kind===kind&&(kind>=3||t.name===kit))
    const local=kind>=3&&(!choices.length||randomize()<.31)
    const source=local?null:pick(choices)
    const velocity=range(.72,1.16)
    const max=kind===2?.094:kind>=3?.25:.20
    const ratio=2**range(-max,max)
    const effect={
       low:2**range(-1.3,1.3),air:2**range(-1.3,1.3),
       rc:1-Math.exp(-tau*range(95,370)/rate),high:1-Math.exp(-tau*range(1700,6900)/rate),
       drive:randomize()<.45?range(.73,3.12):0,compress:range(0,3),
       reflection:range(.01,.25),l0:Math.floor(range(250,870)),l1:Math.floor(range(900,1700)),l2:Math.floor(range(1900,4010))
    }
    const noiseSeed=Math.floor(range(1,1e9))
    const process=randomize()<.78
    descriptors.push({kind,source,velocity,amplitude,noiseSeed,effect,ratio,lag,process})
  }
  hits.forEach((kind,i)=>plan(kind,i?Math.round(rate*range(-.006,.011)):0,i?range(.35,1.15):
    mode==='quiet'||mode==='masked'?range(.13,.41):1))
  if(mode==='tail')plan(2,-Math.round(range(.105,.29)*rate),range(.51,.89))
  const neighbours=mode==='mixed-negative'?Math.floor(range(2,4)):mode==='solo-negative'?1:
    ['alone','duet'].includes(mode)?0:mode==='couple'?2:1
  const first=3+Math.floor(range(0,6))
  for(let i=0;i<neighbours;i++){
    const kind=i?3+Math.floor(range(0,6)):first
    const lag=i===0&&negative?0:Math.round(rate*(randomize()<.72?range(-.015,.02):range(-.16,.22)))
    plan(kind,lag,negative?range(.58,1.16):range(.24,1.05))
  }
  const useFX=style!=='dry'&&style!=='blind'&&(style!=='validation'||j%2===0)
  const truth=[],actors=[]
  for(const d of descriptors){
    const {source,kind,amplitude,lag}=d
    if(style==='solo'&&kind>=3&&!negative)continue
    const v=source?.x??excitation(kind,d.noiseSeed,fold)
    const from=at+lag
    const wet=useFX&&d.process
    const {b,time}=paint(v,from,wet?d.ratio:1,level*amplitude*(wet?d.velocity:1),length,wet?d.effect:null)
    for(let i=0;i<b.length;i++)x[from+i]+=b[i]
    actors.push({kind,time,id:source?.id??'oscillator',level:amplitude})
    if(kind<3)truth.push([kind,time])
  }
  const squash=useFX&&randomize()<.35?range(1.14,3.26):0
  const floor=useFX&&randomize()<.42?range(.00004,.006):0
  let peak=0
  for(let i=0;i<x.length;i++){
    const a=x[i]+(floor?range(-floor,floor):0)
    x[i]=squash?Math.tanh(a*squash):a
    peak=Math.max(peak,Math.abs(x[i]))
  }
  if(peak>.99)for(let i=0;i<x.length;i++)x[i]*=.99/peak
  truth.sort((a,b)=>a[1]-b[1])
  return {x,truth,mode,actors,kit}
}
if(import.meta.main){
 const [stock,dest,...sets]=process.argv.slice(2)
 for(const set of sets){
    const {fold,seeds,source}=design(set)
    const {bank,digest}=instruments(stock,fold)
    const job=record(join(dest,set),fold,source,{set,inventory:digest})
    for(const seed of seeds)job.take(mix(set,seed,bank).x,seed)
    job.done()
 }
}
