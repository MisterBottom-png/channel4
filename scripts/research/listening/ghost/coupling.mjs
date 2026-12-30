/** Controlled tests of strike, resonance and gain. Each row is an
 * unmetered point-process probe. No score, loop or musical recording.
 * The three interventions share the ENTIRE interfering waveform, gain,
 * room and sample origin. Only the directly struck snare changes. */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {random} from '../controls.mjs'
import {sha,unseal} from '../inputs.mjs'
import {equipment} from '../quiet/collisions.mjs'
import {excitation} from '../percussion/nuisances.mjs'

const fs=48000,groups=['kick','snare','cymbals','piano','guitar','bass','plucked','synth','mallet']
const panels={
 'wire-train':['train',209137,288],
 'wire-dev':['validation',210151,96],
 'wire-blind':['blind',214761,144]
}
const textures=['kick','joint','wash','after','separate','noKit']
function contacts(root,prior,extra,fold){
 const set=equipment(root,prior,fold)
 const inventory=join(extra,'stock','inventory.json')
 const v=unseal(inventory)
 assert.equal(v.manifest,sha(file(new URL('./contacts.json',import.meta.url))))
 assert.equal(v.previous['quiet-stock'],set.digest)
 const load=(t,dir=extra)=>{
    const bytes=file(join(dir,'stock',t.key+'.f32'))
    assert.equal(t.fold,fold);assert.equal(sha(bytes),t.key)
    return {...t,x:new Float32Array(new Uint8Array(bytes).buffer)}
 }
 const rows=v.rows.filter(t=>t.fold===fold).map(t=>load(t))
 if(fold==='blind'){
   assert.ok(rows.every(t=>t.bank==='sympathy'&&t.kind==='kick'))
   const original=unseal(join(root,'stock','inventory.json'))
   const index=JSON.parse(file(new URL('../quiet/sources.json',import.meta.url)))
   for(const p of index.brush.items){
      const m=p.path.match(/snare_main\/snare_hit_vl(1|2|11|12)_rr/)
      if(!m)continue
      const t=original.rows.find(x=>x.blob===p.blob)
      const velocity=Number(m[1])<=2?'low':'high'
      rows.push({...load(t,root),velocity,category:'main',mic:'top'})
   }
   assert.equal(rows.filter(t=>t.kind==='snare').length,4)
 }
 const pairs=[]
 for(const low of rows.filter(t=>t.velocity==='low')){
    const match=rows.filter(t=>t.category===low.category&&t.mic===low.mic&&t.velocity==='high'&&
        (fold==='blind'||t.repetition===low.repetition)).sort((a,b)=>a.layer-b.layer)
    assert.equal(match.length,2)
    pairs.push([low,match[fold==='blind'?pairs.length%2:low.layer-1]])
 }
 assert.ok(pairs.length&&pairs.every(q=>q[0].bank===q[1].bank))
 return {set,pairs,kicks:rows.filter(t=>t.kind==='kick'),digest:sha(file(inventory))}
}

/** Force matched audible onset (7.5% short-time RMS) and matched peak
 * AFTER source EQ and shaping. No artificial noise mixed into a contact. */
function impulse(x,raw,at,level,style){
 const {tune,slope,speed,damping}=style
 const a=new Float32Array(Math.min(Math.floor((raw.length-1)/tune),52600))
 let peak=0,power=0,maxBlock=0,avg=0,mult=1
 for(let j=0;j<a.length;j++){
    const f=j*tune,index=Math.floor(f)
    const v=raw[index]+(raw[index+1]-raw[index])*(f-index)
    avg+=speed*(v-avg)
    const z=a[j]=(avg+(v-avg)*slope)*mult*Math.min(1,(a.length-j)/360)
    mult*=damping
    peak=Math.max(peak,Math.abs(z))
    power+=z*z
    if(j%240===239){maxBlock=Math.max(maxBlock,power);power=0}
 }
 assert.ok(maxBlock>0&&Number.isFinite(peak))
 let sync=-1
 power=0
 for(let j=0;j<a.length;j++){
    power+=a[j]*a[j]
    if(j%240===239){
       if(power>=.075**2*maxBlock){sync=j-239;break}
       power=0
    }
 }
 assert.ok(sync>=0)
 const start=Math.round(fs*at)-sync
 for(let j=Math.max(0,-start);j<a.length&&j+start<x.length;j++)x[start+j]+=a[j]*(level/peak)
 return Math.round(fs*at)/fs
}

function triplet(stock,seed,index){
 const {set,pairs,kicks}=stock
 const {fold,melody:sounds}=set
 const r=random(Math.imul(700037,seed)+2037154)
 const pick=a=>a[Math.floor(r()*a.length)]
 const u=(l,h)=>l+r()*(h-l)
 const style=(pitched=false)=>({tune:2**u(pitched?-.49:-.172,pitched?.46:.187),slope:2**u(-1.06,1.15),
      speed:u(.052,.185),damping:Math.exp(-u(0,5.3)/fs)})
 const train=fold==='train',blind=fold==='blind'
 const kit=blind?'brush':pick(set.kitNames),base=set.kitMap[kit]
 const condition=textures[index%textures.length]
 const group=Math.floor(index/textures.length)
 const categories=train?['clean','dirty','dirtiest','standard']:blind?['symp_80s','symp_60s']:['standard']
 const source=categories[group%categories.length]
 const kickSet=source==='standard'?base[0]:kicks.filter(x=>x.category===source)
 const snareSet=pairs.filter(q=>q[0].bank===kit)
 assert.ok(kickSet.length>0&&snareSet.length>0)
 const t=u(2.84,4.27),size=Math.round(t*fs)
 const x=new Float32Array(size),diff=[new Float32Array(size),new Float32Array(size)]
 const bed=[],add=[]
 const hiss=10**u(-5,-2.36),freq=u(.11,.97)
 let f=0
 for(let j=0;j<size;j++){
    f+=freq*((r()-.5)*hiss-f)
    x[j]=f
 }
 const bedtypes=['bass','piano','guitar','synth','plucked','mallet','pizzicato','bowed']
 const preferred=pick(bedtypes)
 const other=(at,level)=>{
    const name=r()<.66?preferred:pick(bedtypes)
    const k=groups.indexOf(name)
    const raw=sounds[name]&&(k<0||r()<.72)?pick(sounds[name]).x:excitation(k,Math.floor(1e8*r()),fold)
    bed.push({time:impulse(x,raw,at,level,style(true)),level,kind:k<0?9:k,role:name})
 }
 for(let at=u(.035,.41);at<t-.21;at+=u(.116,.63))other(at,u(.04,.44))
 const type=pick(['bass','bowed','synth'])
 if(r()<.66)for(let at=u(.04,.38);at<t-.36;at+=u(.44,.97)){
    const k=groups.indexOf(type)
    const raw=sounds[type]?pick(sounds[type]).x:excitation(k,Math.floor(1e8*r()),fold)
    const level=u(.032,.27)
    bed.push({time:impulse(x,raw,at,level,style(true)),level,kind:k<0?9:k,role:type})
 }
 const contact=(kind,at,level,role)=>{
    const raw=pick(kind===0?kickSet:base[kind]).x
    bed.push({time:impulse(x,raw,at,level,style()),level,kind,role})
 }
 const origin=pick(snareSet)[0].category
 const direct=snareSet.filter(v=>v[0].category===origin)
 let last=-1
 const anchored=condition!=='noKit'&&r()<.46
 for(let at=u(.218,.436);at<t-.25;at+=u(.27,.58)){
    const amplitude=u(.114,.68)
    if(anchored&&r()<.40&&at-last>.256)contact(1,at-u(.104,.147),u(.285,.65),'anchor')
    const delay=u(.041,.183)
    if(condition==='after'||condition==='wash'||condition==='separate'){
       const family=condition==='wash'?2:condition==='after'?0:r()<.5?0:2
       contact(family,at-delay,amplitude,'decay')
    }
    if(condition==='kick'||condition==='joint'||condition==='wash'){
       contact(0,at+u(-.011,.010),amplitude,'kick')
    }
    if(condition==='joint'||(condition==='after'&&r()<.61)){
       contact(2,at+u(-.016,.016),amplitude*u(.27,1.14),'cymbal')
    }
    if(r()<.26)other(at+u(-.024,.016),u(.047,.42))
    const z=pick(direct),paint=style()
    const level=amplitude*2**u(-3.43,-1.34)
    const times=diff.map((a,j)=>impulse(a,z[j].x,at,level,paint))
    assert.equal(times[0],times[1])
    add.push({time:times[0],level,kind:1,weak:true,role:'direct'})
    last=at
 }
 assert.ok(add.length)
 const echo=Math.round(fs*u(.003,.051)),late=Math.round(fs*u(.053,.151)),wet=u(.02,.31)
 const room=y=>{
    for(let i=y.length-1;i>=echo;i--)y[i]+=wet*(y[i-echo]-.53*(y[i-late]||0))
 }
 room(x);diff.forEach(room)
 let top=1e-8
 for(const y of [null,...diff])for(let i=0;i<size;i++)top=Math.max(top,Math.abs(x[i]+(y?y[i]:0)))
 const gain=u(.19,.97)/top
 for(let i=0;i<size;i++)x[i]*=gain
 const digest=sha(x)
 return ['absent','soft','scaled'].map((intervention,j)=>{
    const v=j===0?x:x.slice()
    if(j)for(let i=0;i<size;i++)v[i]+=gain*diff[j-1][i]
    const actors=j?bed.concat(add):bed
    const truth=actors.filter(t=>t.kind<=2).map(t=>[t.kind,t.time]).sort((a,b)=>a[1]-b[1])
    return {x:v,seed,tag:{seed,kit,condition,source,origin,intervention,digest,actors,truth}}
 })
}
export function coupling(root,prior,folder,key,permit=false){
 const [fold,start,n]=panels[key]
 assert.equal(permit,fold==='blind')
 const stock=contacts(root,prior,folder,fold)
 return {fold,source:stock.digest,start,n,*cases(){
    for(let j=0;j<n;j++)yield* triplet(stock,start+j,j)
 }}
}
