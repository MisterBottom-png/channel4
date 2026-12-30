/** Random isolated interventions. Each group is eight observations of
 * one nonmusical event, with one pre-rendered component per source.
 * Tails, room, gain and event times are common to every intervention.
 * Do not pass any tags, schedule, filename or other variant to inference. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {random} from '../controls.mjs'
import {sha,unseal} from '../inputs.mjs'
import {excitation} from '../percussion/nuisances.mjs'

const fs=48000
const book={
   'add-train':['train',301709,1120,['rusty','unruly']],
   'add-dev':['validation',318173,192,['gogodze']],
   'kit-dev':['validation',327801,192,['wilkinson']],
   'kit-reserve':['blind',347047,384,['drs','muldjord']]
}
const names=['kick','snare','cymbals','piano','guitar','bass','plucked','synth','mallet','strings']
function sourcePool(folder,fold){
   const old=join(folder,'..','percussion'),quiet=join(folder,'..','quiet'),ghost=join(folder,'..','ghost')
   const roots=fold==='blind'?[join(folder,'stock')]:
      [join(old,'stock'),join(quiet,'stock'),join(quiet,'material'),join(ghost,'stock'),join(folder,'stock')]
   const manifest={},collection=[]
   const banks=JSON.parse(file(new URL('../percussion/banks.json',import.meta.url)))
   for(const root of roots){
      const f=join(root,'inventory.json'),m=unseal(f)
      manifest[root.split('/').slice(-2).join('/')]=sha(file(f))
      if(root===join(folder,'stock'))assert.equal(m.manifest,sha(file(new URL('./sources.json',import.meta.url))))
      for(const row of m.rows){
         if(row.fold!==fold)continue
         const raw=file(join(root,row.key+'.f32'))
         assert.equal(sha(raw),row.key)
         const source=banks[row.bank]?.items.find(t=>t.blob===row.blob)?.path??''
         let category=row.category
         if(!category&&row.kind==='cymbals'){
             const type=source.split('/').at(-1)
             category=/ride|^rd_/.test(source)?'ride':/crash|^cr_/.test(type)||source.includes('crash')?'crash':
              /tight|closed|^hc_|_cl_/.test(type)?'closed':/open|^ho_|_op_|_ho_/.test(type)?'open':'other'
         }
         const kind=names.indexOf(row.kind)
         collection.push({...row,x:new Float32Array(new Uint8Array(raw).buffer),category:category??row.kind,
                  family:kind>=0?kind:9})
      }
   }
   assert(collection.length&&collection.every(x=>x.fold===fold))
   if(fold==='blind')assert(collection.every(x=>['drs','muldjord','growly','osiris','erhu'].includes(x.bank)))
   return {collection,manifest}
}
function tone(target,input,at,level,style){
   const {speed,tilt,rate,release}=style
   const x=input.x,len=Math.min(target.length+12000,Math.floor((x.length-1)/speed))
   const v=new Float32Array(len)
   let low=0,g=1,max=0,block=0,peak=0
   for(let j=0;j<len;j++){
      const index=speed*j,q=Math.floor(index)
      const u=x[q]+(x[q+1]-x[q])*(index-q)
      low+=(u-low)*rate
      const value=v[j]=(low+(u-low)*tilt)*g*Math.min(1,(len-j)/240)
      g*=release
      max=Math.max(max,Math.abs(value))
      block+=value*value
      if(j%240===239){peak=Math.max(peak,block);block=0}
   }
   let anchor=-1
   block=0
   for(let j=0;j<len;j++){
      block+=v[j]*v[j]
      if(j%240===239){
         if(block>=.075**2*peak){anchor=j-239;break}
         block=0
      }
   }
   assert(max>0&&peak>0&&anchor>=0)
   const start=Math.round(at*fs)-anchor,coeff=level/max
   for(let j=Math.max(0,-start);j<len&&j+start<target.length;j++)target[j+start]+=v[j]*coeff
   return Math.round(at*fs)/fs
}

const three=[0,1,2]
function build(stock,fold,kit,seed){
   const pool=stock.collection,training=fold==='train'
   const r=random(Math.imul(738217,seed)+319871)
   const range=(a,b)=>a+(b-a)*r()
   const pick=list=>{assert(list.length>0);return list[Math.floor(r()*list.length)]}
   const group=(k,bank)=>pool.filter(c=>c.family===k&&c.bank===bank)
   const sources=three.map(k=>group(k,kit))
   const speed=(melodic=false)=>({speed:2**range(melodic?-.42:-.187,melodic?.45:.189),
       tilt:2**range(-1.28,1.29),rate:range(.051,.28),release:Math.exp(-range(0,4.87)/fs)})
   const size=Math.round(fs*range(.97,1.25))
   const bed=new Float32Array(size),parts=three.map(()=>new Float32Array(size))
   const actors=[],added=[]
   const hiss=10**range(-5.3,-2.36),color=range(.095,.985)
   let low=0
   for(let j=0;j<size;j++){low+=color*((r()-.5)*hiss-low);bed[j]=low}
   const origin=range(.402,.636),sync=pick([0,0,.005,.009,.014,.021])
   const offset=three.map(()=>sync?range(-sync,sync):0)
   const carry=pick(['dry','dry','dry','cymbal','wash','snare','wash','both'])
   function place(raw,at,level,role,central=false){
      const kind=raw.family
      const time=tone(central?parts[kind]:bed,raw,at,level,speed(kind>=3))
      const a={kind,role,level,time,articulation:raw.kind}
      if(central){
         a.velocity=raw.velocity??'unknown';a.source=raw.category
         a.weak=kind===1&&raw.velocity==='low'
         added.push(a)
      }else actors.push(a)
   }
   if(['wash','cymbal','both'].includes(carry)){
      const lasting=sources[2].filter(v=>['open','ride','crash','china'].includes(v.category))
      const cym=pick(lasting.length&&carry!=='cymbal'?lasting:sources[2])
      place(cym,origin-range(.137,.331),range(.18,.86),'tail')
   }
   if(['snare','both'].includes(carry))place(pick(sources[1]),origin-range(.138,.305),range(.27,.75),'tail')
   const allowed=fold==='blind'?[3,5,9]:[3,5,9,6,4,7,8]
   const pitched=kind=>{
      const a=pool.filter(x=>x.family===kind)
      if(kind===9||fold==='blind'||(a.length&&r()<.83))return pick(a)
      return {family:kind,kind:names[kind],x:excitation(kind,Math.floor(r()*1e8),fold)}
   }
   const main=pick([null,null,3,5,9,5,3,9,pick(allowed)])
   if(main!=null){
      place(pitched(main),origin+(r()<.68?range(-.045,.038):range(-.34,-.065)),range(.056,.57),'interference')
      if(r()<.73)place(pitched(pick(allowed)),range(.035,.31),range(.042,.35),'sustain')
      if(r()<.43)place(pitched(pick(allowed)),origin+range(.08,.247),range(.065,.38),'interference')
   }
   let kick=pick(sources[0])
   if(kit==='unruly'&&r()<.78)kick=pick(sources[0].filter(c=>c.velocity==='kick'))
   const soft=r()<.394
   const other=k=>training&&r()<.265?group(k,'vcsl'):sources[k]
   const snare=pick(soft?sources[1].filter(c=>c.velocity==='low'):other(1).filter(c=>c.velocity!=='low'))
   const cymbal=pick(other(2))
   const ratio=range(.24,.87)
   place(kick,origin+offset[0],ratio*2**range(-1.74,.44),'add',true)
   place(snare,origin+offset[1],ratio*2**range(soft?-3.43:-1.52,soft?-1.31:.56),'add',true)
   place(cymbal,origin+offset[2],ratio*2**range(-2.87,.42),'add',true)
   const echo=Math.round(range(.004,.045)*fs),late=Math.round(range(.05,.134)*fs)
   const wet=range(.014,.295),distort=pick([0,0,0,.28,.63,1.16,2.1])
   for(const v of [bed,...parts]){
      for(let j=size-1;j>=echo;j--)v[j]+=wet*(v[j-echo]-.57*(v[j-late]||0))
   }
   // The pointwise largest absolute value over all eight sums comes from
   // including either every positive source sample or every negative one.
   let peak=0
   for(let j=0;j<size;j++){
      const a=parts[0][j],b=parts[1][j],c=parts[2][j]
      peak=Math.max(peak,bed[j]+Math.max(0,a)+Math.max(0,b)+Math.max(0,c),
                        -bed[j]-Math.min(0,a)-Math.min(0,b)-Math.min(0,c))
   }
   const gain=range(.19,.96)/(distort?Math.tanh(peak*distort):peak)
   const row={seed,kit,carry,sync,main,added,gain,wet,echo,late,distort,parts:parts.map(t=>sha(t))}
   return Array.from({length:8},(_,mask)=>{
      const x=bed.slice(),here=actors.slice()
      for(const k of three)if(mask&(1<<k)){
         const u=parts[k]
         here.push(added[k])
         for(let j=0;j<size;j++)x[j]+=u[j]
      }
      if(distort)for(let j=0;j<size;j++)x[j]=gain*Math.tanh(x[j]*distort)
      else for(let j=0;j<size;j++)x[j]*=gain
      if(!mask)row.digest=sha(x)
      const truth=here.filter(a=>a.kind<3).map(a=>[a.kind,a.time]).sort((a,b)=>a[1]-b[1])
      return {x,seed,tag:{...row,duration:x.length/fs,mask,actors:here,truth}}
   })
}
export function mixtures(folder,key,permit=false){
   const [fold,start,n,kits]=book[key]
   assert.equal(permit,fold==='blind')
   const stock=sourcePool(folder,fold)
   return {fold,source:stock.manifest,start,n,*cases(){
      for(let j=0;j<n;j++)yield* build(stock,fold,kits[j%kits.length],start+j)
   }}
}
