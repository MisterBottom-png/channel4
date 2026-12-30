/** Compound calibration probes. Every attack is an independently
 * chosen, isolated CC0 test sample, never a phrase or melody. Simultaneous
 * sources of the same family have different pitch, noise, response and
 * projection. Development material only, never a held-out test bank. */
import {random} from './controls.mjs'
import {SR,T,targets} from './timbre-controls.mjs'
import {run} from '../../../src/music/pass.ts'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {harmonicField} from '../../../src/music/field.ts'
import {streamSteps} from '../../../src/music/streams.ts'
import {COLOR,colorSteps} from '../../../src/music/color.ts'
import {sha,seal} from './inputs.mjs'
import {writeFileSync as save,readFileSync as file,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {localBank} from './timbre-controls.mjs'
const [bank,path,fold]=process.argv.slice(2)
if(!['train','validation'].includes(fold))throw Error('Development only')
const pool=localBank(bank,fold)
const bankID=sha(file(join(bank,'calibration.json')))
const keys=[1,2,4,7]
const count=fold==='train'?96:32
const examples=[1,2,4,1,2,4,1,2,4,7,7,7]
const size=count*examples.length
const N=T*480
const desc=new Int8Array(size*COLOR*T)
const labels=new Int8Array(size*44*T).fill(-1)
const power=new Uint8Array(size*8*T)
function excitation(g,k,when){
 const a=pool.filter(x=>x.label===k)
 const s=a[Math.floor(g()*a.length)].samples
 const x=new Float32Array(N)
 let start=0,peak=0
 for(const y of s)peak=Math.max(peak,Math.abs(y))
 while(start<s.length-2&&Math.abs(s[start])<peak*.018)start++
 const scale=.07+.17*g(),speed=.84+.35*g(),cut=.45*g(),room=.64*g()
 const delay=Math.round(140+1200*g())
 let v=0,low=0
 for(let j=start,i=when;j<s.length-1&&i<N;j+=speed,i++){
   const h=Math.floor(j)
   const z=s[h]+(s[h+1]-s[h])*(j-h)
   v=v*cut+(1-cut)*z;low=low*.971+.029*v
   x[i]=(v-.64*low)*scale/peak+room*(x[i-delay]||0)
 }
 return {k,x}
}
function scene(seed,j){
 const g=random(9161*seed+j*151+331)
 const x=new Float32Array(N)
 const parts=[]
 // Layer one to four independent attacks. Add the new source while
 // another is still sounding in a subset of the examples.
 const k=examples[j],when=Math.floor((.21+g()*1.14)*SR)
 const m=1+Math.floor(g()*3)
 const other=keys[Math.floor(g()*keys.length)]
 for(let l=0;l<m;l++)parts.push(excitation(g,k,when+Math.floor(g()*.062*SR)))
 if(j>=3&&j<=8||g()<.25)parts.push(excitation(g,other,Math.floor(g()*1.1*SR)))
 if(j>=6&&j<=8)parts.push(excitation(g,k,when+Math.floor(g()*.083*SR)))
 for(const v of parts)for(let i=0;i<N;i++)x[i]+=v.x[i]
 const n=.0026*g()**2,level=.22+g()*.77
 const saturation=g()<.18?4.5:0
 for(let i=0;i<N;i++){
   const u=x[i]*level+n*(g()*2-1)
   x[i]=saturation?Math.tanh(u*saturation)/saturation:u
 }
 return {x,parts}
}
const rows=[],truth=[]
for(let h=0;h<count;h++)for(let j=0;j<examples.length;j++){
 const i=rows.length
 const seed=(fold==='train'?401:601)+h
 const {x,parts}=scene(seed,j)
 const a=harmonicField(T,SR,undefined,true)
 const tracker=peakBank(T,SR,2048,a.observe)
 features(x,SR,tracker)
 const p=tracker.finish(),lines=run(streamSteps(a.data,p.tone))
 const raw=run(colorSteps(a.data,p,lines))
 desc.set(raw,i*COLOR*T);rows.push({pcm:sha(x),descriptors:sha(raw)})
 const expected=targets(parts)
 for(let f=0;f<T;f++){
   const r=expected[f],z=i*T+f
   labels.set(r.flags,z*44)
   const m=r.power.reduce((a,b)=>a+b,0)
   for(let c=0;c<8;c++)power[z*8+c]=Math.round(255*Math.sqrt(r.power[c]/(m||1)))
 }
 truth.push({seed,kind:'compound',scene:j})
 if((i+1)%96===0)console.log(i+1,size)
}
mkdirSync(path,{recursive:true})
const block=(name,x)=>{
 save(join(path,name+'.bin'),x,{mode:0o600,flag:'wx'})
 return {name,bytes:x.byteLength,sha:sha(x)}
}
const meta={code:sha(file(new URL(import.meta.url))),bankID,split:fold,count:size,hz:25,bank:true,frames:T,global:56,local:32,features:COLOR}
seal(join(path,'input.json'),{...meta,rows,data:block('input',desc)})
seal(join(path,'labels.json'),{...meta,labels:block('targets',labels),power:block('power',power),source:sha(file(join(path,'input.json'))),rows:truth})
