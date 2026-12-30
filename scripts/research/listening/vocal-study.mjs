/** Research only. No person, word, speech or voice model. These tests
 * deliberately look for false positives in a candidate singing cue.
 * Never send these scores to play or to the public inspector. */
import {activity,lineLevel} from '../../../src/music/activity.ts'
import {features} from '../../../src/music/features.ts'
import {peakBank} from '../../../src/music/peaks.ts'
import {voices} from '../../../src/music/voices.ts'
import {clamp,smooth} from '../../../src/math.ts'
import {random} from './controls.mjs'
import {seal,sha,unseal} from './inputs.mjs'
import {deserialize} from 'node:v8'
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'

function evidence(p,v){
 const x=v.lead,level=lineLevel(p,x)
 const {spans}=activity(x,level,p.tone.length/25)
 return spans.map(s=>{
   let valid=0,modulated=0,tone=0,friction=0
   for(let j=Math.round(s.start*25)+7;j<s.end*25-7;j+=2){
     const center=x.pitch[j]
     if(center<45||center>83)continue
     let size=0,power=0,glide=0
     for(let k=j-7;k<=j+7;k++)if(x.presence[k]>.46){
       size++;power+=(x.pitch[k]-center)**2
       if(k>j-7&&x.pitch[k-1])glide+=Math.min(.5,Math.abs(x.pitch[k]-x.pitch[k-1]))
     }
     if(size<12)continue
     valid++
     const value=Math.sqrt(power/size)
     modulated+=smooth(.043,.16,value)*(1-smooth(.4,.96,value))*smooth(.03,.085,glide/size)
     tone+=p.steady[j];friction+=p.residue[j]
   }
   const e=valid?clamp(.19*s.continuity+.35*modulated/valid+.23*tone/valid+.07*smooth(.06,.32,friction/valid)+.16*smooth(.03,.23,s.modulation)):0
   return {...s,strength:e*smooth(.38,.93,s.end-s.start)}
 })
}
function analog(kind,seed){
 const x=new Float32Array(12000*7.6),rng=random(seed*817+19)
 const f=168+rng()*168,rate=4+rng()*2.9
 let p=0,q=0
 for(let i=0;i<x.length;i++){
   const t=i/12000
   const gap=t>2.65&&t<3.36
   const b=2*Math.PI*t,noise=rng()-.5
   const voiced=kind==='voiced-like'||kind==='bowed-like'
   const pitch=f*(1+.013*Math.sin(rate*b)*(voiced?1:.05)+.031*Math.sin(.63*b))
   p+=2*Math.PI*pitch/12000
   q=.87*q+.13*noise
   let y=Math.sin(p)+.42*Math.sin(2*p)+.24*Math.sin(3*p)
   switch(kind){
     case 'voiced-like': y+=Math.sin(4*p)*(.5+.32*Math.sin(1.7*b))+.1*noise;break
     case 'bowed-like':y+=.3*Math.sin(p*4)+.04*noise;break
     case 'distorted':y=Math.tanh(3*y)+.15*q;break
     case 'wind-like':y=Math.sin(p)+.07*noise;break
     case 'pad':y+=.9*Math.sin(p*1.004)+.6*Math.sin(p*.99);break
     case 'crowd-like':y=q*6+.5*noise;break
     case 'speech-like':y=(Math.sin(p+.32*Math.sin(8*b))+.8*q+noise*.4)*Math.max(0,Math.sin(3.21*b));break
   }
   x[i]=gap?0:y*.16*(.82+.17*Math.sin(1.3*b))
 }
 const a=peakBank(x.length/480,12000)
 features(x,12000,a)
 return a.finish()
}
const [source,dest]=process.argv.slice(2)
const records=[]
function inspect(p,id,kind) {
 const v=voices(p,'track'),rows=evidence(p,v)
 const d=p.tone.length/25
 const sum=arr=>arr.reduce((s,t)=>s+t.end-t.start,0)
 const hot=rows.filter(s=>s.strength>=.64)
 records.push({kind,id,duration:d,active:sum(rows),claimed:sum(hot),spans:rows.length,claims:hot.length,
   invalidGap:kind==='piano'?null:hot.some(h=>h.start<3.2&&h.end>2.89)})
}
for(const k of ['voiced-like','bowed-like','wind-like','distorted','pad','crowd-like','speech-like'])
 for(let i=113;i<119;i++)inspect(analog(k,i),i,k)
for(const row of unseal(join(source,'manifest.json')).rows){
 const raw=file(join(source,row.id+'.obs'))
 if(sha(raw)!==row.hash)throw Error('Mismatched peaks')
 inspect(deserialize(raw).peaks,row.id,'piano')
}
const groups={}
for(const kind of new Set(records.map(r=>r.kind))){
 const v=records.filter(r=>r.kind===kind),sum=k=>v.reduce((s,r)=>s+r[k],0)
 groups[kind]={n:v.length,seconds:sum('duration'),active:sum('active'),claims:sum('claimed'),spans:sum('claims')}
 console.log(kind,(sum('claimed')/sum('duration')).toFixed(3))
}
seal(dest,{groups,records,code:sha(file('scripts/research/listening/vocal-study.mjs'))})
