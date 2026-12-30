/** Unmetered point-process stress, with exact component clocks. Signals
 * never leave this process. No musical fragments or recording synthesis.
 * Each pair shares a background, including the noisy bow continuity test. */
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {random} from '../controls.mjs'
import {unseal,sha} from '../inputs.mjs'
import {instruments} from '../percussion/mixes.mjs'
import {excitation} from '../percussion/nuisances.mjs'

const rate=48000, tau=2*Math.PI
const choices=['kick','snare','cymbals','piano','guitar','bass','plucked','synth','mallet']
const cases=['pizzicato','shortBow','tremolo','bowReturn','multiple','bowed','bass','piano','synth','guitar','mallet','combined']
export const designs={
   'stress-train':['train',101101,480],
   'stress-dev':['validation',106601,120],
   'stress-fresh':['blind',134081,240],
   'strings-train':['train',121005,192],
   'strings-dev':['validation',127410,96],
   'strings-fresh':['blind',135522,120]
}
export function equipment(root,previous,fold){
    const src=join(root,'stock','inventory.json')
    const registered=unseal(src)
    const banks=fold==='blind'?[]:instruments(join(previous,'stock'),fold).bank
    assert.equal(registered.previous,sha(file(join(previous,'stock','inventory.json'))))
    assert.equal(registered.manifest,sha(file(new URL('./sources.json',import.meta.url))))
    const all=banks.map(t=>({...t,kind:choices[t.kind]}))
    for(const t of registered.rows)if(t.fold===fold){
       const raw=file(join(root,'stock',t.key+'.f32'))
       assert.equal(sha(raw),t.key)
       all.push({x:new Float32Array(new Uint8Array(raw).buffer),name:t.bank,kind:t.kind})
    }
    const kitNames=fold==='blind'?['kit','brush']:fold==='train'?['rusty','unruly']:['gogodze']
    const kitMap=Object.fromEntries(kitNames.map(k=>[k,choices.slice(0,3).map(n=>all.filter(t=>t.name===k&&t.kind===n))]))
    for(const k in kitMap)assert.ok(kitMap[k].every(a=>a.length))
    const melody=Object.fromEntries([...new Set(all.map(t=>t.kind))].filter(k=>!choices.slice(0,3).includes(k))
                    .map(k=>[k,all.filter(t=>t.kind===k)]))
    assert.ok(melody.bowed.length&&melody.pizzicato.length)
    return {fold,kitNames,kitMap,melody,digest:sha(file(src))}
}
export function schedule(id){
 const [fold,start,n]=designs[id]
 const strings=id.startsWith('strings-')
 return Array.from({length:n},(_,i)=>{
    const mode=cases[i%(strings?6:cases.length)]
    const seed=start+i
    return (strings?[false]:[false,true]).map(withDrums=>({mode,seed,withDrums,i,fold,strings}))
 }).flat()
}

/** Excitation time, measured after local coloring, gain and resampling.
 * Noise, rub, saturation and multiple acoustic returns are nuisances.
 * Alignment floors use only the isolated component, never the detector. */
function strike(x,raw,from,r,level,role,articulation,swing=0){
 const range=(a,b)=>a+(b-a)*r()
 const pitched=role>=3
 const factor=2**range(-.16,role===2?.095:.18)
 const pitch=factor*(pitched?2**range(-.28,.34):1)
 const ratio=range(.53,1.58),damp=range(.42,1.72)
 const shift=(pitched&&r()<.52)?range(.001,.017):0
 const wobble=tau*range(3.2,9.7)/rate
 const friction=pitched&&r()<.63?range(.003,.084):0
 const bow=articulation==='bowReturn'
 const short=articulation==='shortProxy'
 const trem=articulation==='tremProxy'
 const dip=range(.17,.43),mod=tau*range(9,19),edge=range(.001,.02)
 const depth=range(.3,.96),cut=range(.085,.19)
 const n=Math.min(x.length-from,Math.ceil(raw.length/Math.max(.15,pitch*(1-shift))))
 assert.ok(n>240)
 const v=new Float32Array(n)
 let lo=0,top=0,peak=0,total=0
 let q=0,stop=0
 for(let j=0;j<n&&q<raw.length-1;j++){
    const index=Math.floor(q),t=j/rate
    let a=raw[index]+(raw[index+1]-raw[index])*(q-index)
    q+=pitch*(1+shift*Math.sin(wobble*j)+swing*Math.min(.3,t))
    if(trem)a*=1-.5*depth*(1-Math.cos(mod*t))
    if(bow){
       const distance=(t-dip)/edge
       a*=1-depth/(1+distance*distance)
       if(Math.abs(distance)<3)a+=(r()-.5)*friction/(1+.24*distance*distance)
    }
    if(short)a*=Math.min(1,Math.max(0,(cut-t)*80))
    if(friction>0&&j<1900)a+=friction*(2*r()-1)*Math.exp(-j*.003)
    lo+=.061*(a-lo)
    const y=v[j]=lo*ratio+(a-lo)*damp
    top=Math.max(top,Math.abs(y))
    total+=y*y
    if(j%240===239){peak=Math.max(peak,total);total=0}
    stop=j+1
 }
 assert.ok(peak>1e-14)
 const scale=level/top
 let onset=-1,power=0
 for(let j=0;j<stop;j++){
    const f=j>stop-480?Math.max(0,(stop-j)/480):1
    x[from+j]+=f*scale*v[j]
    power+=v[j]*v[j]
    if(j%240===239){
       if(onset<0&&power>=.075**2*peak)onset=j-239
       power=0
    }
 }
 assert.ok(onset>=0)
 return {time:(from+onset)/rate,kind:role,articulation,level,turn:bow&&stop/rate>dip+.06?from/rate+dip:null}
}

export function collide(roster,task){
    const {fold,withDrums,mode,seed,i,strings}=task
    assert.equal(fold,roster.fold)
    const rng=random(Math.imul(123047,seed)+984311)
    const range=(a,b)=>a+(b-a)*rng()
    const sample=v=>v[Math.floor(v.length*rng())]
    const kit=roster.kitNames[(i+Math.floor(i/cases.length))%roster.kitNames.length]
    const set=roster.kitMap[kit],sounds=roster.melody
    const n=Math.floor(rate*range(4.3,6.16))
    const duration=n/rate,x=new Float32Array(n)
    const actors=[],truth=[]
    const hiss=10**range(-5,-2.1),f=range(.04,.77)
    let noise=0
    for(let j=0;j<n;j++){
       noise+=f*(2*rng()-1-noise)
       x[j]=noise*hiss
    }
    const response=range(.017,.315),delay=Math.round(range(.004,.064)*rate)
    const drive=rng()<.5?range(.54,2.4):0,scale=range(.27,.96)
    const decay=range(.03,.54),transient=range(.003,.016)
    const compress=rng()>.57?range(.45,1.9):0
    function other(role,at,level){
       let articulation=role
       if(role==='combined')role=sample(['synth','bass','guitar','piano','pizzicato','bowed','mallet'])
       if(role==='shortBow')role=sounds.staccato?'staccato':sounds.spiccato?'spiccato':'bowed'
       if(role==='tremolo'&&!sounds.tremolo){role='bowed';articulation='tremProxy'}
       if(role==='bowReturn')role='bowed'
       if(role==='multiple')role=sample(['bowed','pizzicato'])
       if(articulation==='shortBow')articulation=role==='bowed'?'shortProxy':role
       const kind=choices.indexOf(role)
       let raw
       if(sounds[role]&&(kind<0||rng()<.72)){
          raw=sample(sounds[role]).x
       }else{
          assert.ok(kind>=3)
          raw=excitation(kind,Math.floor(rng()*1e8),fold)
       }
       actors.push(strike(x,raw,Math.round(at*rate),rng,level,kind<0?9:kind,articulation,range(-.024,.024)))
    }
    const density=range(.13,.41)
    const bowed=['bowed','tremolo','bowReturn'].includes(mode)
    for(let t=range(.03,.4);t<duration-.28;){
       const loud=range(.062,.51)
       const joint=mode==='multiple'?Math.floor(range(2,5)):!strings&&rng()<.27?2:1
       for(let j=0;j<joint;j++)other(mode,t+range(-.012,.013),loud*range(.44,1.15))
       t+=bowed?range(.43,.98):density*range(.38,1.69)
    }
    if(!strings){
       // A sustained interfering source with independent, unclocked attacks.
       const bed=sample(['bowed','bass','synth','piano','guitar'])
       for(let t=range(.02,.58);t<duration-.2;t+=range(.29,1.18)){
           other(bed,t,range(.033,.26))
       }
    }
    const base=sha(x)
    if(withDrums){
       const fg=random(Math.imul(seed,15777)+991)
       const gain=(a,b)=>a+fg()*(b-a)
       const recent=[-1,-1,-1]
       function hit(k,t,level,weak=false){
          if(t<0||t>=duration-.13||t-recent[k]<[.092,.057,.044][k])return
          const raw=set[k][Math.floor(fg()*set[k].length)].x
          const a=strike(x,raw,Math.round(t*rate),fg,level,k,weak?'ghost':'contact')
          recent[k]=t
          a.weak=weak
          actors.push(a);truth.push([k,a.time])
       }
       for(let t=gain(.075,.3);t<duration-.29;t+=gain(.104,.451)){
          const k=Math.floor(fg()*3),loud=gain(.097,.62)
          hit(k,t,loud)
          const b=(k+(fg()<.5?1:2))%3
          if(fg()<.43)hit(b,t+gain(-.012,.018),gain(.22,1.02)*loud)
          // Contact of a low-level snare following a loud foreground hit.
          if(fg()<.34)hit(1,t+gain(.062,.159),gain(.103,.299)*loud,true)
       }
    }
    const fast=1-Math.exp(-1/(rate*transient)),slow=1-Math.exp(-1/(rate*decay))
    let max=0,env=0
    for(let j=0;j<n;j++){
       const v=x[j]+response*(x[j-delay]||0)
       env+=(Math.abs(v)-env)*(Math.abs(v)>env?fast:slow)
       const u=v/(1+compress*env)
       x[j]=drive?Math.tanh(u*drive):u
       max=Math.max(max,Math.abs(x[j]))
    }
    assert.ok(max>1e-4&&Number.isFinite(max))
    for(let j=0;j<n;j++)x[j]*=scale/max
    truth.sort((a,b)=>a[1]-b[1])
    return {x,base,actors,truth,mode,kit,seed}
}
