/** Random, nonlexical calibration excitations. Each voice is a band-limited
 * sweep with a moving tract filter, never a person, a tune or a word.
 * Confusers share pitch ranges, jitter, AM/FM and envelope distributions.
 * Raw waveforms live only for the current mixture. */
import {random} from './controls.mjs'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {sha} from './inputs.mjs'
import {FAMILIES} from '../../../src/music/color.ts'
export const SR=12000,T=112,SAMPLES=T*480
const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const voices=['articulate','soft','hum','tuned','harmony','choir','supported','answer']
const negatives=['speech','violin','synth','electric','sax','flute','artificial','piano','bass','guitar','pad','crowd','unlabeled']
export const sceneNames=[...voices,...negatives]
const others=['piano','synth','guitar','electric','violin','bass','flute','sax']
const vocal=t=>voices.includes(t)
function label(t){
 const type=vocal(t)?'singing':t==='violin'?'strings':t==='pad'||t==='artificial'?'synth':t==='electric'?'guitar':t
 return Math.min(7,FAMILIES.indexOf(type)<0?7:FAMILIES.indexOf(type))
}
export function localBank(path,fold){
 if(!path)return null
 if(fold!=='train'&&fold!=='validation')throw Error('Control bank cannot enter independent tests')
 const rows=JSON.parse(file(join(path,'calibration.json'))).rows.filter(r=>r.fold===fold)
 return rows.map(({label,hash,pcm})=>{
   const buf=file(join(path,'notes',hash+'.bin'))
   if(sha(buf)!==pcm)throw Error('Invalid calibration file')
   const samples=new Float32Array(new Uint8Array(buf).buffer)
   return {label:FAMILIES.indexOf(label)<0?7:FAMILIES.indexOf(label),samples,hash}
 })
}
export function specifications(split,bank=false){
 const [first,end]=({development:[113,160],train:[401,496],validation:[601,632],reserve:[2003,2066]})[split]
 const names=bank?['piano','strings','guitar','unknown','piano','strings','guitar','blend','blend']:sceneNames
 const result=[]
 for(let seed=first;seed<=end;seed++)for(const [scene,kind] of names.entries()){
   result.push({scene,kind,seed,bank})
 }
 return result
}
function volumeEnvelope(g,spoken,percussion){
 const rate=spoken?.09+.18*g():percussion?.24+1.1*g():.27+1.35*g()
 const soft=.008+(spoken?.041:percussion?.002:.116)*g()
 let t=g()*.42
 const windows=[]
 while(t<5){
   const dur=rate*(.5+g()*.95),pause=g()<.30?.12+g()*.55:g()*.045
   const age=percussion?1.5+g()*5.6:g()*.49
   const offset=g(),gain=.38+.62*g()
   windows.push({t,end:t+dur,dur,offset,gain,age,soft})
   t+=dur+pause
 }
 return windows
}
function scale(x,level){
 let p=0,m=0
 for(let i=0;i<x.length;i++){p+=x[i]*x[i];m=Math.max(m,Math.abs(x[i]))}
 const w=p?Math.min(.94/m,level/Math.sqrt(p/x.length)):0
 for(let i=0;i<x.length;i++)x[i]*=w
}
function excite(g,kind,amp,lo,hi,shared){
 const speech=kind==='speech',sing=vocal(kind),human=speech||sing
 const struck=['guitar','electric','piano','bass'].includes(kind)
 const open=volumeEnvelope(g,speech,struck)
 const pivot=kind==='bass'?47+90*g():kind==='flute'?210+540*g():speech?86+154*g():100+(sing?404:490)*g()
 const base=shared||pivot,fp=new Float32Array(T),x=new Float32Array(SAMPLES)
 const nvoice=kind==='choir'?4:kind==='pad'?2:1
 const drift=.01+.29*g(),spin=tau*(.11+.78*g()),offset=g()*tau
 const width=kind==='tuned'?.0009:(kind==='artificial'?.018:g()**1.25*.024)
 const vr=tau*(3.4+4.3*g()),trem=tau*(2.9+5.9*g()),amount=g()*.23
 const tract=.64+.73*g(),phoneme=(speech?4:1.04)+g()*(speech?6:3)
 const vibrato=g()*tau,artic=g()*tau
 const tone=kind==='flute'?1.5+g():g()*.86+.48,rolled=.86+.14*g()
 const odd=.32+.67*g(),notch=g(),stretch=kind==='piano'?.00001+.00037*g():0
 const breath=kind==='flute'||human?.004+.067*g():.045*g()
 const bow=kind==='violin'?.001+.01*g():0
 const noise=kind==='crowd'||kind==='unlabeled'
 const noteCount=Math.min(19,Math.ceil(6820/base)),shape=new Float64Array(noteCount+1)
 const hzAt=t=>base*(1+drift*Math.sin(t*spin+offset))
 for(let j=1;j<=noteCount;j++)shape[j]=(.57+.86*g())*Math.pow(j,-tone)*(j%2?1:odd)
 const formants=Array.from({length:34},()=>[290+650*g(),790+1620*g(),2150+1320*g()])
 for(let z=0;z<nvoice;z++){
   const detune=nvoice>1?1+(g()-.5)*.045:1
   const motion=kind==='choir'?g()*6:0
   const partial=new Float64Array(noteCount+1),prev=partial.slice(),phases=partial.slice()
   let a=tau*g(),ix=0,y=0,last=0,rough=0
   const hop=60
   for(let i=0;i<x.length;i+=hop){
     const t=i/SR
     while(ix<open.length&&open[ix].end<t)ix++
     const window=open[ix]
     if(!window||t<window.t||t<lo||t>=hi)continue
     const {dur,soft,gain,age}=window
     const time=t-window.t,portion=time/dur
     const w=phoneme*t+window.offset
     const index=Math.min(formants.length-2,Math.floor(w))
     const weight=clamp((w-index)*2-.63)
     const [a1,a2,a3]=formants[index],b=formants[index+1]
     const f1=tract*(a1+(b[0]-a1)*weight),f2=tract*(a2+(b[1]-a2)*weight),f3=tract*(a3+(b[2]-a3)*weight)
     const vg=width*Math.sin(vr*t+vibrato+motion+(human?.5*Math.sin(artic+t*4):0))
     const bend=speech?(window.offset-.5)*.32+.16*Math.sin(portion*3.86):
      sing?.025*Math.sin(t*phoneme+artic)-.044*Math.exp(-time*21):0
     rough=.84*rough+.16*(g()-.5)
     const center=hzAt(struck?window.t:t)
     let hz=detune*center*(1+bend+vg+(bow+.007)*rough)
     if(kind==='tuned')hz=base*Math.round(28*hz/base)/28
     if(!z&&i%480===0&&!noise)fp[i/480]=69+12*Math.log2(hz/440)
     const env=clamp(time/soft)*clamp((window.end-t)/Math.min(.067,dur*.19))*
       clamp((hi-t)/.043)*clamp((t-lo)/.043)*Math.exp(-age*time)*(1+amount*Math.sin(trem*t+offset))*gain
     prev.set(partial)
     let power=0
     for(let j=1;j<=noteCount;j++){
       const h=j*hz
       let v=h>5630?0:shape[j]
       if(human){
         // A continuously changing resonance and a weaker nasal path.
         const r=(f,c)=>1/(1+((h-f)/c)**2)
         v*=kind==='hum'?.26+3.1*r(290*tract,123)+.36*r(f2,209):
           .19+5.1*r(f1,88)+4.2*r(f2,131)+2.6*r(f3,202)+.28*r(3800,290)
       }else if(kind==='sax')v*=.35+2.7/(1+((h-(tone*1100+74*Math.sin(t*3)))/420)**2)
       else if(kind==='violin')v*=.7+3.4/(1+((h-2370*tract)/580)**2)
       else if(struck)v*=Math.exp(-time*j*(.23+notch*.45))*Math.abs(Math.cos(j*notch))
       else v*=rolled**j
       if(noise)v=0
       partial[j]=v;power+=v*v
     }
     const norm=1/Math.sqrt(Math.max(.01,power))
     for(let j=1;j<=noteCount;j++)partial[j]*=env*norm
     const k=tau*hz/SR
     for(let q=0;q<hop;q++){
       const c=Math.cos(a)*2,progress=q/hop
       let value=0,u=Math.sin(a),v=0
       for(let j=1;j<=noteCount;j++){
         const wave=stretch?Math.sin(j*a+phases[j]):u
         value+=wave*(prev[j]+progress*(partial[j]-prev[j]))
         if(stretch)phases[j]+=j*k*(Math.sqrt(1+stretch*j*j)-1)
         const next=c*u-v;v=u;u=next
       }
       a+=k
       y=.87*y+.13*(2*g()-1)
       const air=(noise?.65:breath)*(y-last*.46)+bow*(2*g()-1)
       last=y
       const aspirate=human?breath*Math.exp(-time*26)*(2*g()-1):0
       const pulse=noise?(g()-.5)*.14:0
       const sig=value+env*(air+pulse+aspirate)
       x[i+q]+=kind==='electric'||kind==='tuned'?Math.tanh(sig*2.35):sig
     }
   }
 }
 scale(x,amp)
 return {x,fp,k:label(kind),base}
}

/** Non-tonal transients and environmental residue have no instrument label. */
function clutter(g,level) {
 const x=new Float32Array(SAMPLES)
 const hits=2+Math.floor(g()*21)
 for(let j=0;j<hits;j++){
   const k=Math.floor(g()*(x.length-1)),base=60+g()*3100
   const lambda=.992+.0075*g(),noise=g()**2
   let y=1
   for(let i=k;i<x.length&&y>.005;i++){
     const v=(i-k)/SR
     x[i]+=y*((1-noise)*(2*g()-1)+noise*Math.sin(tau*v*base*Math.exp(-v*5)))
     y*=lambda
   }
 }
 scale(x,level)
 return x
}

function background(g,parts,gen,sound){
 const start=g()*.45,end=3.45+g()
 const amp=.019+.064*g(),weak=g()<.3
 const n=1+Math.floor(g()*2.2)
 const f=others[Math.floor(g()*others.length)]
 for(let s=0;s<n;s++){
   const kind=s?others[Math.floor(g()*others.length)]:f
   const lo=s?g()*3.2:start
   const hi=s?lo+.51+2.7*g():end
   parts.push(gen(kind,(weak?.53:1)*amp,lo,hi))
 }
 if(sound==='soft'&&n===1)parts.push(gen('pad',.044,0,4.48))
}
function isolated(g,bank,name){
 const available=bank.filter(x=>name==='blend'||x.label===label(name))
 const {samples,hash,label:idx}=available[Math.floor(g()*available.length)]
 const x=new Float32Array(SAMPLES),level=.014+.13*g(),speed=.88+g()*.24
 const soft=g()*.54,lowcut=g()*.48
 let a=0
 const threshold=samples.reduce((m,p)=>Math.max(m,Math.abs(p)),0)*.023
 while(a<samples.length&&Math.abs(samples[a])<threshold)a++
 let offset=Math.floor(g()*.8*SR)
 while(offset<x.length){
   let last=0,z=0
   for(let j=Math.max(0,a-290);j<samples.length-1&&offset<x.length;j+=speed,offset++){
     const i=Math.floor(j)
     const raw=samples[i]+(samples[i+1]-samples[i])*(j-i)
     const next=last*soft+raw*(1-soft)
     x[offset]=next-z*lowcut
     z=.95*z+.05*next;last=next
   }
   offset+=Math.floor((.12+g()*.48)*SR)
 }
 scale(x,level)
 return {x,k:idx,hash}
}
export function timbreScene({scene,kind,seed,bank},sources){
 const nseed=(seed*96337+1211*(scene+1)+(bank?8563:0))|0
 const g=random(nseed),pcm=new Float32Array(SAMPLES),parts=[]
 let voices=0
 const gen=(kind,amp,lo=0,hi=T/25,tie=0)=>excite(random(nseed+193339*(++voices)),kind,amp,lo,hi,tie)
 if(bank){
   parts.push(isolated(g,sources,kind))
   if(kind==='blend'||g()<.25)parts.push(isolated(g,sources,'blend'))
   if(g()<.45)parts.push(gen(others[Math.floor(g()*others.length)],.035,g(),3.6+g()))
 }else{
   const lo=kind==='answer'?1.54:g()*.55,hi=4.47-.95*g()
   const amp=(kind==='soft'?.006:.041)+g()*(kind==='soft'?.018:.10)
   const main=gen(kind,amp,lo,hi)
   parts.push(main)
   if(kind==='harmony')parts.push(gen('articulate',amp*(.41+g()*.68),lo+g()*.83,hi,main.base*(1.14+g()*.62)))
   if(kind==='answer')parts.push(gen('violin',.11,0,1.66+g()*.27,main.base))
   if(kind==='soft'||kind==='supported'||g()<.52)background(g,parts,gen,kind)
 }
 for(const v of parts)for(let i=0;i<pcm.length;i++)pcm[i]+=v.x[i]
 const noise=g()*.0022,bright=g()<.45?clutter(g,.004+.045*g()):null
 const scale=10**(-1.32*g()),echo=37+Math.round(g()*1800)
 const mix=g()<.49?.09+.39*g():0
 for(let i=0;i<pcm.length;i++){
   const z=pcm[i]+(bright?.[i]??0)+noise*(2*g()-1)
   pcm[i]=Math.max(-1,Math.min(1,z*scale+mix*(pcm[i-echo]??0)))
 }
 return {pcm,parts}
}
export function targets(parts){
 const labels=parts.map(({x,fp,k})=>{
   const rms=new Float32Array(T)
   for(let f=0;f<T;f++){
     let sum=0
     for(let q=Math.max(0,f*480-240);q<Math.min(SAMPLES,f*480+240);q++)sum+=x[q]*x[q]
     rms[f]=Math.sqrt(sum/480)
   }
   return {rms,fp,k,active:Math.max(.000035,.028*Math.max(...rms))}
 })
 return Array.from({length:T},(_,f)=>{
   const flags=new Array(8).fill(0),sources=[],power=new Array(8).fill(0)
   let unknown=false
   for(const {k,rms,fp,active} of labels)if(rms[f]>=active){
     flags[k]=1;power[k]+=rms[f]**2
     if(fp?.[f])sources.push([fp[f],k])
     else if(!fp)unknown=true
   }
   return {flags,sources,power,unknown}
 })
}
