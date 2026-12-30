/** Blinded. Never read score times or annotations in this process.
 * Predicted values stay outside the repository. Aggregates only in reports. */
import {registerVote} from '../../../src/music/register.ts'
import {voices} from '../../../src/music/voices.ts'
import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {serialize,deserialize} from 'node:v8'
import {join} from 'node:path'
import {sha,seal,unseal} from './inputs.mjs'
const [cache,dest,variants='path,motion,register,blend']=process.argv.slice(2)
const {rows,key,code}=unseal(join(cache,'manifest.json'))
const predictions=[]
mkdirSync(dest,{recursive:true})
const take=a=>a.filter((_,i)=>!(i%4))
for(const row of rows){
 const data=file(join(cache,row.id+'.obs'))
 if(sha(data)!==row.hash)throw Error('observation mismatch')
 const obs=deserialize(data)
 const out={legacy:{lead:{pitch:take(obs.register),presence:take(obs.voicing),direction:take(obs.contour)},
   chroma:obs.chroma}}
 const costs={}
 for(const v of variants.split(',')){
   const t=performance.now()
   if(v==='votes'){
     const row=out.motion??voices(obs.peaks,'motion')
     for(const [k,direction] of Object.entries(registerVote(obs.peaks,row.lead,out.legacy.lead.direction)))
       out[k]={...row,lead:{...row.lead,direction}}
   }else {
     const next=out[v]=voices(obs.peaks,v)
     if(['motion','ridge','harmony','string','track'].includes(v)){
       const votes=registerVote(obs.peaks,next.lead,out.legacy.lead.direction)
       for(const key of ['chord','flexible'])out[v+'-'+key]={...next,lead:{...next.lead,direction:votes[key]}}
     }
   }
   costs[v]=performance.now()-t
 }
 const bytes=serialize({signals:out,centroid:take(obs.centroid)})
 save(join(dest,row.id+'.out'),bytes,{flag:'wx'})
 predictions.push({...row,digest:sha(bytes),costs,tuning:obs.peaks.tuning,tuningStrength:obs.peaks.tuningStrength})
 console.log(row.id,costs)
}
seal(join(dest,'manifest.json'),{code:{...code,voices:sha(file('src/music/voices.ts')),vote:sha(file('src/music/register.ts')),predict:sha(file('scripts/research/listening/contour-predict.mjs'))},key,predictions})
