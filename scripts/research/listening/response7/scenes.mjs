/** Irregular, non-musical laboratory contexts. Separate source loader for
 * each split. Inference is given one render in isolation. Every clip in
 * an eight-way set differs only by inclusion of the indicated strikes.
 * Reference positions use the same anchored 5 ms RMS rule as T6. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha,unseal} from '../inputs.mjs'
import {random} from '../controls.mjs'
import {excitation} from '../percussion/nuisances.mjs'
const rate=48000,ids=[0,1,2],keys=['kick','snare','cymbals','piano','guitar','bass']
const groups={train:['unruly','rusty'],validation:['gogodze','wilkinson'],reserve:['acoustic','electronic']}
const bass={train:'swag',validation:'fashion',reserve:'plucks'}
export const conditions=['repeat','variation','unfamiliar','coupled']
export function sourceBank(lab,fold){
   assert(fold==='train'||fold==='validation')
   const kits=groups[fold]
   const sounds=[]
   for(const dir of ['percussion','ghost','triple']){
      if(dir==='triple'&&fold==='train')continue
      const root=join(lab,dir,'stock')
      const inv=unseal(join(root,'inventory.json'))
      for(const row of inv.rows){
          if(row.fold!==fold||!(kits.includes(row.bank)||row.bank===bass[fold]))continue
          const id=keys.indexOf(row.kind)
          assert([0,1,2,5].includes(id))
          const raw=file(join(root,row.key+'.f32'))
          assert.equal(sha(raw),row.key)
          sounds.push({id,bank:row.bank,soft:row.velocity==='low',code:row.key,x:new Float32Array(new Uint8Array(raw).buffer)})
      }
   }
   for(const name of kits)for(const k of ids)assert(sounds.some(s=>s.id===k&&s.bank===name))
   assert(sounds.some(s=>s.id===5))
   return sounds
}
const at=t=>Math.round(t*rate)
const seconds=i=>i/rate
function timbre(x,speed,bright,cut){
   const n=Math.floor((x.length-1)/speed),v=new Float32Array(n)
   const damp=Math.exp(-cut/rate)
   let low=0,g=1,max=0,energy=0,peak=0
   for(let j=0;j<n;j++){
      const s=j*speed,i=Math.floor(s)
      const sample=x[i]+(x[i+1]-x[i])*(s-i)
      low+=.18*(sample-low)
      const y=v[j]=(low+bright*(sample-low))*g*Math.min(1,(n-j)/192)
      g*=damp
      max=Math.max(max,Math.abs(y));energy+=y*y
      if(j%240===239){peak=Math.max(peak,energy);energy=0}
   }
   assert(max>0&&peak>0)
   let anchor=-1
   energy=0
   for(let j=0;j<n;j++){
      energy+=v[j]*v[j]
      if(j%240===239){
         if(energy>=peak*.075**2){anchor=j-239;break}
         energy=0
      }
   }
   assert(anchor>=0)
   for(let j=0;j<n;j++)v[j]/=max
   return {v,anchor}
}
export function design(fold,id){
   assert(Object.hasOwn(groups,fold)&&Number.isSafeInteger(id)&&id>=0)
   const block=Math.floor(id/8)
   return {fold,id,seed:({train:583021,validation:683021,reserve:783021})[fold]+id,
     kit:groups[fold][id%2],condition:conditions[(id>>1)%4],
     quiet:(block+Math.floor(id/2))%2===0,
     sync:['exact','offset','spread'][(block+Math.floor(id/2))%3],
     carry:['ring','short','dry','ring','after'][(3*block+id)%5]}
}
/** The common bed and individual sources are built once, then summed
 * without per-variant normalization. The peak bound is taken jointly. */
export function scene(sounds,d){
   const {seed,fold,condition,kit,quiet,sync,carry}=d
   const rand=random(Math.imul(seed,12769)+5471)
   const range=(a,b)=>a+(b-a)*rand()
   const pick=list=>{assert(list.length>0);return list[Math.floor(rand()*list.length)]}
   const size=at(range(12.4,15.2))
   const centre=at(range(4.2,seconds(size)-3.4))
   const bed=new Float32Array(size),added=ids.map(()=>new Float32Array(size))
   const actors=[],targets=[]
   const banks=ids.map(k=>sounds.filter(s=>s.bank===kit&&s.id===k))
   const low=sounds.filter(s=>s.bank===bass[fold])
   const available=banks[1].filter(t=>t.soft===quiet)
   const chosen=[pick(banks[0]),pick(available.length?available:banks[1]),pick(banks[2])]
   const pitch=pick(low)
   const effects=[...chosen,pitch].map(()=>[2**range(-.055,.055),2**range(-.4,.4),range(0,.92)])
   const edits=new Map()
   const render=(who,where,level,matrix=bed,alt=false,tag='context')=>{
      const k=who.id
      const [speed,bright,cut]=effects[k===5?3:k]??[1,1,0]
      let cached=edits.get(who)
      if(!cached||alt){
        cached=timbre(who.x,speed*(alt?2**range(-.044,.044):1),bright*(alt?2**range(-.45,.45):1),cut+(alt?range(0,1):0))
        if(!alt)edits.set(who,cached)
      }
      const {v,anchor}=cached
      const start=where-anchor
      for(let j=Math.max(0,-start);j<v.length&&start+j<size;j++)matrix[start+j]+=v[j]*level
      const actor={kind:k,time:seconds(where),level,tag,soft:!!who.soft,weak:k===1&&level<.17}
      if(matrix===bed)actors.push(actor)
      else targets.push(actor)
   }
   const alt=condition==='variation'
   const first=condition==='unfamiliar'
   const tied=condition==='coupled'
   const donors=chosen.map((s,k)=>first?pick(banks[k].filter(c=>c!==s)):s)
   const lowOther=pick(low.filter(s=>s!==pitch))
   const offset=sync==='exact'?[0,0,0]:sync==='offset'?[0,pick([-240,240]),pick([-480,480])]:
          [0,pick([-1,1])*at(range(.011,.026)),pick([-1,1])*at(range(.006,.018))]
   const ringing=carry==='ring'||carry==='after'
   const bassAt=centre+(rand()<.61?0:at(range(-.058,.026)))
   const noise=10**range(-5,-3.18)
   let floor=0
   for(let j=0;j<size;j++){floor+=.28*(2*rand()-1-floor);bed[j]=floor*noise}
   const locations=[]
   // Independently placed active context with one central intervention.
   // Isolate some reference hits, and independently confuse other events.
   for(let i=at(.32);i<size-at(.42);i+=at(range(.235,.466)))if(Math.abs(i-centre)>at(.53))locations.push(i)
   const order=locations.map(x=>[rand(),x]).sort((a,b)=>a[0]-b[0]).map(z=>z[1])
   const repeats=ids.map((k)=>k)
   for(const [idx,pos] of order.entries()){
      const target=idx<18?repeats[idx%3]:pick([0,0,1,1,2,2,2,5])
      const set=new Set([target])
      if(idx>=9&&rand()<.54)set.add(pick([0,1,2,5]))
      if(tied&&(set.has(0)||set.has(1))){set.add(0);set.add(1)}
      if(tied&&set.has(0))set.add(5)
      if(idx>=18&&rand()<.32)set.add(5)
      for(const k of set){
         const when=pos+(k===target||tied?0:at(range(-.031,.031)))
         const src=k===5?(first?lowOther:pitch):donors[k]
         const other=idx>=14&&rand()<.32
         const variant=k===5?low:banks[k]
         const use=other?pick(first?variant.filter(s=>s!==(k===5?pitch:chosen[k])):variant):src
         render(use,when,range(.2,k===2?.71:.93),bed,alt)
      }
   }
   // The comparison may contain the same bass attack with no drums.
   // Keep most bass controls independent of the heaviest kick accents.
   for(let i=0;i<5;i++){
      const pos=order[(i*4+1)%order.length]+at(range(.072,.113))
      if(tied||Math.abs(pos-centre)<at(.42))continue
      render(first?lowOther:pitch,pos,range(.29,.84),bed,alt)
   }
   if(carry!=='dry')render(pitch,bassAt,range(.29,.96),bed,false,'bass')
   else render(lowOther,centre-at(.14),range(.18,.67),bed,false,'bass')
   if(ringing){
       const k=carry==='after'?1:2
       render(donors[k],centre-at(range(.14,.37)),range(.37,.84),bed,false,'tail')
   }
   if(rand()<.77){
      const k=pick([3,4,6,7,8])
      const x=excitation(k,seed*33+761,fold==='reserve'?'blind':fold)
      render({id:k,x},centre+at(range(-.17,.029)),range(.084,.53),bed,false,'pitch')
   }
   const levels=[range(.27,.75),quiet?range(.043,.16):range(.21,.56),range(.105,.57)]
   for(const k of ids)render(chosen[k],centre+offset[k],levels[k],added[k],false,'added')
   const lag=at(range(.005,.027)),tail=at(range(.046,.095)),wet=range(.02,.16)
   const drive=pick([0,0,0,.4,.87,1.8])
   for(const x of [bed,...added])for(let i=size-1;i>=lag;i--)x[i]+=wet*(x[i-lag]-.57*(x[i-tail]??0))
   let peak=0
   for(let j=0;j<size;j++){
       const a=added[0][j],b=added[1][j],c=added[2][j]
       peak=Math.max(peak,bed[j]+Math.max(0,a)+Math.max(0,b)+Math.max(0,c),-bed[j]-Math.min(0,a)-Math.min(0,b)-Math.min(0,c))
   }
   const gain=range(.29,.91)/(drive?Math.tanh(peak*drive):peak)
   const duration=size/rate
   return {d,targets,actors,duration,centre:centre/rate,gain,drive,render(mask){
       assert(Number.isInteger(mask)&&mask>=0&&mask<=7)
       const x=bed.slice(),truth=[...actors]
       for(const k of ids)if(mask&(1<<k)){
           const v=added[k]
           for(let j=0;j<size;j++)x[j]+=v[j]
           truth.push(targets[k])
       }
       if(drive)for(let j=0;j<size;j++)x[j]=gain*Math.tanh(x[j]*drive)
       else for(let j=0;j<size;j++)x[j]*=gain
       const labels=truth.filter(a=>a.kind<3).map(a=>[a.kind,a.time]).sort((a,b)=>a[1]-b[1])
       return {x,truth:labels,mask}
   }}
}
