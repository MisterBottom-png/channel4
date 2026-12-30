/** Run the frozen T6 detector and save, for every clip, the candidate times,
 * the three probabilities and the final hits. Labels go to a separate file.
 * usage: node t6.mjs clips  DATA SET OUT          (SET is a mixtures.mjs book name)
 *        node t6.mjs files  OUT a.f32 b.f32 ...   (48 kHz mono or 2-channel interleaved, see name.json) */
import {readFileSync as file,writeFileSync as save,mkdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'
import os from 'node:os'
const L=new URL('../../scripts/research/listening/',import.meta.url)
const {load}=await import(new URL('triple/correction.ts',L).href)
const wire=()=>JSON.parse(file(new URL('triple/candidate.json',L)))
export function detector(){
   const m=load(wire())
   return {cuts:m.cuts,detect(left,right=left){
      const probs=[]
      const hits=m.detect(left,right,p=>probs.push(p[0],p[1],p[2]))
      return {hits:hits.map(h=>[{impact:0,strike:1,tick:2}[h.kind],h.peak]),probs}
   }}
}
if(!isMainThread){
   const {mode,part,parts,args}=workerData,d=detector()
   if(mode==='clips'){
      const {mixtures}=await import(new URL('triple/mixtures.mjs',L).href)
      const [data,set]=args,m=mixtures(join(data,'study/triple'),set,set==='kit-reserve')
      let i=0
      for(const {x,tag,seed} of m.cases()){
         const mine=(i>>3)%parts===part,at=i++
         if(!mine)continue
         const r=d.detect(x)
         parentPort.postMessage({at,seed,tag,hits:r.hits})
      }
   }else{
      const [out,...paths]=args
      paths.forEach((p,i)=>{
         if(i%parts!==part)return
         const b=file(p),v=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
         const n=v.length/2,l=new Float32Array(n),r=new Float32Array(n)
         for(let j=0;j<n;j++){l[j]=v[2*j];r[j]=v[2*j+1]}
         const same=l.every((a,j)=>a===r[j])
         const q=same?d.detect(l):d.detect(l,r)
         parentPort.postMessage({at:i,name:basename(p),duration:n/48000,hits:q.hits})
      })
   }
}else if(process.argv[1]===fileURLToPath(import.meta.url)){
   const [mode,...args]=process.argv.slice(2),parts=os.cpus().length,rows=[]
   await Promise.all(Array.from({length:parts},(_,part)=>new Promise((ok,no)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{mode,part,parts,args}})
      w.on('message',r=>{rows[r.at]=r});w.on('error',no);w.on('exit',c=>c?no(Error('exit '+c)):ok())
   })))
   const out=mode==='clips'?args[2]:args[0]
   mkdirSync(join(out,'..'),{recursive:true})
   save(out,JSON.stringify(rows))
   console.log('saved',rows.length,out)
}
