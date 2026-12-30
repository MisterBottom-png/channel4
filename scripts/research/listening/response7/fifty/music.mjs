/** Local music is diagnostic only. Never persist PCM. Keep names, hashes,
 * per-song positions and traces outside the output and repository. Every
 * version of a masked example goes through the full single-buffer worker.
 */
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync as file,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {sha,seal,unseal} from '../../inputs.mjs'
import {random} from '../../controls.mjs'
import {coincidences} from '../matches.mjs'
import {instruments} from './held.mjs'
import {locked} from './registration.mjs'
import {isolate} from './isolated.mjs'

const keys=[0,1,2],methods=['base','observed'],hz=48000
const rms=(x,start,n)=>{
    let v=0
    for(let i=0;i<n;i++)v+=(x[start+i]||0)**2
    return Math.sqrt(v/n)
}
export function localAudio(path){
   const b=execFileSync('ffmpeg',['-nostdin','-v','error','-i',path,'-map','0:a:0','-ar','48000',
             '-ac','2','-f','f32le','pipe:1'],{maxBuffer:640*1024*1024})
   assert(b.length%8===0&&b.length>=hz*8*16)
   const z=new Float32Array(b.buffer,b.byteOffset,b.length/4)
   const left=new Float32Array(z.length/2),right=new Float32Array(left.length)
   for(let j=0;j<left.length;j++){left[j]=z[j*2];right[j]=z[j*2+1]}
   return [left,right]
}
export function unlabelled(r){
   const stamp=([k,v])=>k*1e9+Math.round(v*200)
   const base=new Set(r.base.map(stamp)),seen=new Set(r.observed.map(stamp))
   assert.equal(base.size,r.base.length)
   assert.equal(seen.size,r.observed.length)
   return {proposals:r.n,duration:r.duration,cost:r.cost,
       ...Object.fromEntries(methods.map(m=>[m,coincidences(r[m])])),
       added:keys.map(k=>r.observed.filter(t=>t[0]===k&&!base.has(stamp(t))).length),
       removed:keys.map(k=>r.base.filter(t=>t[0]===k&&!seen.has(stamp(t))).length)}
}
/** First 5 ms RMS block clearing 7.5% of the peak block. */
function transient(x){
   let high=0
   for(let i=0;i<x.length;i+=240)high=Math.max(high,rms(x,i,240))
   let at=0
   while(at<x.length&&rms(x,at,240)<.075*high)at+=240
   assert(high>0&&at<x.length)
   const level=rms(x,at,1920)
   assert(level>0)
   const pulse=x.slice(Math.max(at-480,0),at+hz)
   for(let j=0;j<pulse.length;j++)pulse[j]*=Math.min(1,(pulse.length-j)/960)/level
   return {pulse,pre:Math.min(at,480)}
}
/** Eight equal-length excerpts selected from fixed fractions. The choice
 * depends on duration and trial index, never on a name or detector output.
 * Vary the isolated takes across recordings by a predeclared numeric seed. */
export function experiment(audio,signals,index,j){
   const n=14*hz
   const start=Math.floor((j+.5)/8*(audio[0].length-n))
   const channels=audio.map(a=>a.slice(start,start+n))
   assert(channels.length===2&&channels.every(a=>a.length===n))
   const rng=random(Math.imul(88547,index+1)+(j+1)*53419)
   const kitType=j%2?'electronic':'acoustic'
   const quiet=!!(j&2),donors=!!(j&4)
   const timing=['same','adjacent','spread'][(index+j)%3]
   const centre=Math.round((6.2+1.6*rng())*hz)
   const delta=timing==='same'?[0,0,0]:timing==='adjacent'?[0,240,-240]:[0,-912,1104]
   const times=delta.map(t=>(t+centre)/hz)
   const bank=keys.map(k=>{
      const all=signals.filter(t=>t.id===k&&t.bank===kitType)
      const group=all.filter(t=>k!==1||t.soft===quiet)
      const list=group.length?group:all
      assert(list.length)
      return transient(list[Math.floor(rng()*list.length)].x)
   })
   const local=where=>Math.max(.018,Math.sqrt((rms(channels[0],where-9600,19200)**2+
       rms(channels[1],where-9600,19200)**2)/2))
   function add(out,k,where,level){
      const {pulse,pre}=bank[k]
      for(let i=0;i<pulse.length;i++)out[where-pre+i]+=pulse[i]*level
   }
   const floor=local(centre)
   const layers=keys.map(k=>{
      const x=new Float32Array(n)
      add(x,k,centre+delta[k],floor*(k===1&&quiet?.24:1.10))
      return x
   })
   // Optional exact donor repeats at irregular, distinct times. Every
   // version gets identical donors. None within a second of the target.
   if(donors){
      const same=new Float32Array(n)
      const at=[1.04,2.52,4.31,9.20,10.96,12.42].map(t=>Math.round((t+rng()*.18)*hz))
      for(const [i,t] of at.entries())add(same,i%3,t,local(t)*1.6)
      for(const channel of channels)for(let i=0;i<n;i++)channel[i]+=same[i]
   }
   let top=.01
   for(let i=0;i<n;i++){
      const m=Math.max(Math.abs(channels[0][i]),Math.abs(channels[1][i]))
      top=Math.max(top,m+Math.abs(layers[0][i])+Math.abs(layers[1][i])+Math.abs(layers[2][i]))
   }
   const gain=Math.min(1,.98/top)
   function render(mask){
      return channels.map(src=>{
         const x=src.slice()
         for(const k of keys)if(mask&(1<<k))for(let i=0;i<n;i++)x[i]+=layers[k][i]
         for(let i=0;i<n;i++)x[i]*=gain
         return x
      })
   }
   return {times,kitType,quiet,donors,timing,render}
}
const close=(calls,k,time,window)=>calls.filter(([kind,t])=>k===kind&&Math.abs(t-time)<=window+1e-8)
           .sort((a,b)=>Math.abs(a[1]-time)-Math.abs(b[1]-time))[0]?.[1]
/** A response already present in the omission arm is indeterminate.
 * No event outside the injected strike has a new truth label. */
export function contrast(rows,times,ms,method){
   assert.equal(rows.length,8)
   const tol=ms/1000
   const near=rows.map(t=>keys.map(k=>close(t[method],k,times[k],tol)))
   const sites=[]
   const flags=keys.map(k=>{
      const r={pairs:0,occupied:0,response:0,newResponse:0,disappeared:0,retained:0,
          exact:0,adjacent:0,full:0,fullClear:0,changedFarAdded:0,changedFarRemoved:0}
      for(let on=0;on<8;on++)if(on&(1<<k)){
         const off=on^(1<<k),a=near[off][k],b=near[on][k]
         r.pairs++
         r.occupied+=+(a!=null)
         r.response+=+(b!=null)
         r.disappeared+=+(b==null&&a!=null)
         r.retained+=+(a!=null&&b!=null)
         if(b!=null&&a==null){
            r.newResponse++
            const error=Math.abs(b-times[k])
            r.exact+=+(error<=.0025)
            r.adjacent+=+(error>.0025&&error<=.0075)
         }
         if(on===7){r.full=+(b!=null);r.fullClear=+(b!=null&&a==null)}
         const remote=arm=>new Set(rows[arm][method].filter(t=>Math.abs(t[1]-times[k])>1.1)
              .map(([c,t])=>c*1e9+Math.round(t*200)))
         const x=remote(on),y=remote(off)
         r.changedFarAdded+=[...x].filter(q=>!y.has(q)).length
         r.changedFarRemoved+=[...y].filter(q=>!x.has(q)).length
         sites.push({on,k,clear:+(b!=null&&a==null),occupied:+(a!=null)})
      }
      assert.equal(r.pairs,4)
      assert.equal(r.response,r.retained+r.newResponse)
      return r
   })
   const ticks=near[7].map(x=>Math.round(x*200))
   const all=+flags.every(f=>f.full)
   const width=all?Math.max(...ticks)-Math.min(...ticks):Infinity
   return {flags,sites,all,confirmed:+flags.every(f=>f.fullClear),same:+(width===0),
        adjacent:+(width===1),near25:+(width>1&&width<=5),loose:+(all&&width>5)}
}
async function run(folder,root,manifest,chosen){
   const {lock,model}=locked()
   const {signals,source}=instruments(folder)
   const entries=Object.entries(JSON.parse(file(manifest))).sort(([a],[b])=>a<b?-1:a>b?1:0)
   assert(entries.length===14)
   assert(chosen.every(tag=>entries.some(q=>q[0]===tag)))
   mkdirSync(join(root,'recordings'),{recursive:true,mode:0o700})
   await isolate(model,async predict=>{
      for(const [index,[id,input]] of entries.entries()){
         if(chosen.length&&!chosen.includes(id))continue
         assert(/^[a-zA-Z-]+$/.test(id))
         const path=join(root,'recordings',id+'.json')
         const digest=sha(file(input))
         if(!existsSync(path)){
            const audio=localAudio(input)
            const full=unlabelled(await predict(...audio))
            const tests=[]
            for(let j=0;j<8;j++){
               const {times,kitType,quiet,donors,timing,render}=experiment(audio,signals,index,j)
               const rows=[]
               for(let m=0;m<8;m++)rows.push(await predict(...render(m)))
               const checks=[]
               for(const ms of [50,25])for(const method of methods)checks.push({
                   ms,method,...contrast(rows,times,ms,method)})
               tests.push({kitType,quiet,donors,timing,checks})
            }
            seal(path,{id,index,digest,source,lock,full,tests})
         }
         const v=unseal(path)
         assert.equal(v.tests.length,8)
         for(const [k,t] of Object.entries({id,index,digest,source,lock}))assert.equal(v[k],t)
         console.log(id,v.full.base.types,v.full.observed.types)
      }
   })
}
if(import.meta.main)await run(...process.argv.slice(2,5),process.argv.slice(5))
