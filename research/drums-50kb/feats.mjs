/** Candidate features for the T6-based detectors, with the frozen T6 outputs.
 * Row layout (float32): frame, T6 p[3], strength[3], then (wide) the 996 shared
 * features of response7/fifty/CONTRACT.md, or (x) only the 361 input features.
 * usage: node feats.mjs clips OUT LAYOUT DATA SET [seedOffset groups]
 *        node feats.mjs files OUT LAYOUT a.f32 ...      LAYOUT = p | x | wide
 * Writes OUT.f32 and OUT.json. */
import {readFileSync as file,writeFileSync as save,mkdirSync,openSync,writeSync,closeSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'
import os from 'node:os'
const L=new URL('../../scripts/research/listening/',import.meta.url),S=new URL('../../src/',import.meta.url)
const from=(b,k)=>import(new URL(k,b).href)
export const WIDTH={p:7,x:7+361,wide:7+996}
async function analyser(layout){
   const {load}=await from(L,'triple/correction.ts'),{fields}=await from(L,'quiet/fields.ts')
   const {patches,PATCH,PLANE}=await from(L,'ghost/patch.ts'),{bands,local,D}=await from(L,'triple/bands.ts')
   const {lowPitch}=await from(L,'triple/low-pitch.ts'),{colour}=await from(L,'triple/colour.ts')
   const {collectInput}=await from(S,'music/tiles.ts')
   const m=load(JSON.parse(file(new URL('triple/candidate.json',L)))),W=WIDTH[layout]
   const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
   return (l,r=l)=>{
      const {pcm,air}=collectInput(l,r),list=fields(pcm,12000,air),n=list.length,probs=new Float64Array(3*n)
      let q=0
      const hits=m.infer(list,pcm.length/12000,()=>patches(l,r),p=>{probs.set(p,q);q+=3},m.pitchBank?lowPitch(pcm):undefined)
      const out=new Float32Array(n*W)
      const wide=layout==='wide',read=wide&&patches(l,r),low=wide&&lowPitch(pcm),hue=wide&&colour(),band=wide&&bands(),ctx=wide&&local(list,probs)
      const v=new Float32Array(PATCH),f=new Float32Array(D+64)
      list.forEach(({frame,values:x},i)=>{
         let at=i*W
         out[at]=frame
         for(let k=0;k<3;k++){
            out[at+1+k]=probs[3*i+k];const j=[0,12,30][k]
            out[at+4+k]=clamp(Math.max(x[j],k===1?x[18]:k===2?x[24]:x[6]*.54))
         }
         if(layout==='p')return
         out.set(x,at+7)
         if(!wide)return
         at+=7+361
         read.write(frame,v);band(v,x,f);ctx(i,f);out.set(f.subarray(0,192),at);at+=192
         low(frame,out,at);at+=64
         hue(v,out,at);at+=64
         for(let p=0;p<3;p++){
            let mean=0
            for(let j=0;j<PLANE;j++)mean+=v[p*PLANE+j]
            mean/=PLANE
            for(let j=0;j<PLANE;j++){const m=v[p*PLANE+j];out[at++]=2*m/(m+mean+1e-8)-1}
         }
         for(let k=0;k<3;k++)out[at++]=probs[3*i+k]
      })
      return {out,n,duration:pcm.length/12000,hits:hits.map(h=>[{impact:0,strike:1,tick:2}[h.kind],h.peak])}
   }
}
if(!isMainThread){
   const {mode,part,parts,layout,args}=workerData,run=await analyser(layout)
   const post=(r,meta)=>parentPort.postMessage({...meta,n:r.n,duration:r.duration,hits:r.hits,out:r.out},[r.out.buffer])
   if(mode==='clips'){
      const {mixtures}=await from(L,'triple/mixtures.mjs')
      const [data,set]=args,m=mixtures(join(data,'study/triple'),set,set==='kit-reserve')
      let i=0
      for(const {x,tag,seed} of m.cases()){const at=i++;if((at>>3)%parts===part)post(run(x),{at,seed,tag})}
   }else args.forEach((p,at)=>{
      if(at%parts!==part)return
      const b=file(p),v=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),n=v.length/2
      const l=new Float32Array(n),r=new Float32Array(n)
      for(let j=0;j<n;j++){l[j]=v[2*j];r[j]=v[2*j+1]}
      post(l.every((a,j)=>a===r[j])?run(l):run(l,r),{at,name:basename(p,'.f32')})
   })
}else if(process.argv[1]===fileURLToPath(import.meta.url)){
   const [mode,out,layout,...args]=process.argv.slice(2),parts=os.cpus().length,rows=[]
   mkdirSync(dirname(out),{recursive:true})
   const fd=openSync(out+'.f32','w');let offset=0
   await Promise.all(Array.from({length:parts},(_,part)=>new Promise((ok,no)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{mode,part,parts,layout,args}})
      w.on('message',({out:x,...r})=>{if(x.length)writeSync(fd,x);rows[r.at]={...r,offset};offset+=r.n})
      w.on('error',no);w.on('exit',c=>c?no(Error('exit '+c)):ok())
   })))
   closeSync(fd)
   save(out+'.json',JSON.stringify({layout,width:WIDTH[layout],count:offset,rows}))
   console.log('saved',rows.length,'items',offset,'candidates',out)
}
