/** Matched interference contrasts. This additional training/dev experiment
 * never uses a reserved kit, the TimGM diagnostics, or whole performances.
 * An arbitrary excitation is added to a second copy of the same competing
 * signal. Preserve the same interfering strikes, coloring, room and clock.
 */
import {strict as assert} from 'node:assert'
import {readFileSync as file,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {random} from '../controls.mjs'
import {sha,seal} from '../inputs.mjs'
import {equipment} from './collisions.mjs'
import {excitation} from '../percussion/nuisances.mjs'
import {fields,FIELDS} from './fields.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
const kinds=['kick','snare','cymbals','piano','guitar','bass','plucked','synth','mallet']
const panels={'contrast-train':['train',163317,432],'contrast-dev':['validation',168147,144]}
const fs=48000

function randomize(seed){
 const r=random(Math.imul(seed,791121)+9226)
 return {r,pick:a=>a[Math.floor(r()*a.length)],u:(lo,hi)=>lo+r()*(hi-lo)}
}
/** Render an isolated component with independent tuning, envelope,
 * air noise, filtering and delayed resonant return. Measure its own start. */
function add(x,q,level,sound,kind,role,hit){
 const {r,u}=q
 const from=Math.round(fs*hit),cym=kind===2
 const factor=2**u(-.235,.235)
 const m=Math.min(x.length-from,Math.floor((sound.length-1)/factor))
 const a=new Float32Array(m)
 const hi=u(.32,1.9),low=u(.34,2.7),damp=u(.047,.256),attack=u(2,kind>2?620:142)
 const release=Math.exp(-u(cym?.28:.65,kind===1?10:4)/fs)
 const pitch=kind>2&&r()<.4?u(-.045,.055):0
 const click=u(0,kind>2?.091:.022)
 let sum=0,peak=0,top=0,v=0,amp=1,j=0
 for(let i=0;i<m;i++){
   const k=Math.floor(j)
   const z=k>=sound.length-1?0:sound[k]+(sound[k+1]-sound[k])*(j-k)
   j+=factor*(1+pitch*i/fs)
   v+=damp*(z-v)
   const raw=(v*low+(z-v)*hi)*Math.min(1,i/attack)
   const t=a[i]=(raw+(i<1232?click*(r()-.5)*(1-i/1232)**4:0))*amp
   amp*=release
   sum+=t*t
   peak=Math.max(peak,Math.abs(t))
   if(i%240===239){top=Math.max(top,sum);sum=0}
 }
 let at=-1
 sum=0
 for(let i=0;i<m;i++){
    x[from+i]+=a[i]*level/peak*Math.min(1,(m-i)/490)
    sum+=a[i]*a[i]
    if(i%240===239){
       if(at<0&&sum>=.075**2*top)at=i-239
       sum=0
    }
 }
 assert.ok(at>=0&&top>0&&Number.isFinite(peak))
 return {kind,level,role,time:(from+at)/fs}
}
export function contrast(stock,seed,i){
 const q=randomize(seed),{u,pick,r}=q
 const length=Math.floor(u(1.95,3.15)*fs),t=length/fs
 const kit=pick(stock.kitNames),samples=stock.kitMap[kit],sounds=stock.melody
 const target=[1,0,1,2,1,0,1,2][i%8]
 const challenge=i%7
 const bed=[],newHits=[]
 const x=new Float32Array(length),diff=new Float32Array(length)
 const z=randomize(seed+295700)
 const hiss=10**u(-5,-2.14),freq=u(.12,.99)
 let f=0
 for(let j=0;j<length;j++){
    f+=freq*((r()-.5)*hiss-f)
    x[j]=f
 }
 const roles=['piano','guitar','bass','plucked','synth','mallet','pizzicato','bowed',sounds.spiccato?'spiccato':'staccato']
 const bedType=pick(roles)
 const other=(at,level)=>{
    const role=r()<.65?bedType:pick(roles)
    const k=kinds.indexOf(role)
    const source=sounds[role]&&(k<0||r()<.75)?pick(sounds[role]).x:excitation(k,Math.floor(1e8*r()),stock.fold)
    bed.push(add(x,q,level,source,k<0?9:k,role,at))
 }
 if(challenge!==6)for(let at=u(.05,.4);at<t-.21;at+=u(.134,.71))other(at,u(.036,.4))
 let last=-1
 for(let at=u(.085,.29);at<t-.27;at+=u(.20,.54)){
    const level=u(.17,.65)
    const k=(target+pick([1,2]))%3
    if(challenge!==1){
       bed.push(add(x,q,level,pick(samples[k]).x,k,'opponent',at))
       if(challenge===2||r()<.12){
           const k2=3-k-target
           bed.push(add(x,q,level*u(.35,1.14),pick(samples[k2]).x,k2,'partner',at+u(-.019,.013)))
       }
    }
    if(challenge===1||challenge===4||r()<.2)other(at+u(-.008,.014),level*u(.41,.97))
    const weak=challenge===3||challenge===5||z.r()<.21
    const delay=challenge===5?z.u(.045,.15):challenge===0?z.u(-.051,.105):z.u(-.021,.021)
    if(at+delay-last<.108)continue
    const added=level*(weak?z.u(.113,.388):z.u(.43,1.12))
    const a=add(diff,z,added,z.pick(samples[target]).x,target,weak?'weak':'introduced',at+delay)
    last=at+delay
    newHits.push({...a,weak})
 }
 const echo=Math.round(fs*u(.007,.041)),echo2=Math.round(fs*u(.047,.113)),reflection=u(.01,.27)
 const drive=r()<.7?u(.44,2.64):0,volume=u(.15,.88)
 const compress=r()<.5?u(.2,2.1):0
 const audio=take=>{
   const y=new Float32Array(length)
   let max=0,env=0
   for(let j=0;j<length;j++){
      const v=x[j]+(take?diff[j]:0)+reflection*((y[j-echo]||0)-.51*(y[j-echo2]||0))
      env+=(Math.abs(v)-env)*(Math.abs(v)>env?.021:.00026)
      const s=v/(1+env*compress)
      y[j]=drive?Math.tanh(s*drive):s
      max=Math.max(max,Math.abs(y[j]))
   }
   for(let j=0;j<length;j++)y[j]*=volume/max
   const actors=take?[...bed,...newHits]:bed
   const truth=actors.filter(v=>v.kind<3).map(v=>[v.kind,v.time]).sort((a,b)=>a[1]-b[1])
   assert.ok(y.every(Number.isFinite)&&newHits.length)
   return {x:y,seed,kit,mode:'overlap-'+challenge,target,take,actors,truth}
 }
 return [audio(false),audio(true)]
}
function run(root,prior,cache,key){
 assert.ok(Object.hasOwn(panels,key))
 const [fold,start,n]=panels[key]
 const stock=equipment(root,prior,fold)
 const fd=openSync(join(cache,key+'.f32'),'wx',0o600)
 const hash=createHash('sha256')
 const rows=[],labels=[]
 let offset=0
 for(let i=0;i<n;i++){
    const pair=contrast(stock,start+i,i)
    assert.ok(pair[1].truth.length>pair[0].truth.length)
    for(const {x,...tag} of pair){
       const {pcm,air}=collectInput(x)
       const hits=fields(pcm,12000,air)
       const v=new Float32Array(hits.length*(FIELDS+1))
       for(const [j,obj] of hits.entries()){
           v[j*(FIELDS+1)]=obj.frame
           v.set(obj.values,j*(FIELDS+1)+1)
       }
       assert.ok(v.every(Number.isFinite))
       hash.update(v)
       assert.equal(writeSync(fd,v),v.byteLength)
       rows.push({offset,n:hits.length,seed:tag.seed,duration:pcm.length/12000,digest:sha(x)})
       labels.push(tag)
       offset+=hits.length
    }
    if(i%48===47)console.log(key,i+1,offset)
 }
 closeSync(fd)
 const source=Object.fromEntries(['counter.mjs','collisions.mjs','fields.ts','../percussion/nuisances.mjs','../../../../src/music/tiles.ts',
    '../../../../src/music/input.ts','../../../../src/music/transients.ts'].map(k=>[k,sha(file(new URL(k,import.meta.url)))]))
 const path=join(root,'features',key+'.json')
 seal(path,{name:key,fold,code:source,stock:stock.digest,rows,width:FIELDS,count:offset,digest:hash.digest('hex')})
 seal(join(root,'features',key+'-target.json'),{source:sha(file(path)),labels,fold})
 console.log(key,rows.length,offset,labels.reduce((z,t)=>z+t.truth.length,0),'sealed')
}
if(import.meta.main)for(const id of process.argv.slice(5))run(...process.argv.slice(2,5),id)
