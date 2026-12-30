/** Long-running T6 worker. Reads one JSON job per line on stdin:
 *   {"id":"mdb/full_mix/Rock","raw":"/dev/shm/x.f32","channels":2,"out":"/cache/root"}
 * raw = float32 little-endian, 48 kHz, interleaved. Writes OUT/<id>.json, .frames.i32,
 * .p.f32 (3 T6 scores per proposal) and .x.f32 (361 features per proposal), then prints one JSON line. */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {createInterface} from 'node:readline'
import {runT6} from './t6.mjs'

const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
for await (const line of createInterface({input:process.stdin})){
   if(!line.trim())continue
   const job=JSON.parse(line)
   try{
      const b=readFileSync(job.raw),a=new Float32Array(b.buffer,b.byteOffset,b.byteLength>>2)
      let l,r
      if(job.channels===1)l=r=Float32Array.from(a)
      else{
         const n=a.length>>1
         l=new Float32Array(n);r=new Float32Array(n)
         for(let i=0;i<n;i++){l[i]=a[2*i];r[i]=a[2*i+1]}
      }
      const res=runT6(l,r),base=join(job.out,job.id)
      mkdirSync(dirname(base),{recursive:true})
      writeFileSync(base+'.frames.i32',raw(res.frames))
      writeFileSync(base+'.p.f32',raw(res.probs))
      writeFileSync(base+'.x.f32',raw(res.x))
      writeFileSync(base+'.json',JSON.stringify({id:job.id,channels:job.channels,duration:res.duration,
         proposals:res.frames.length,cuts:res.cuts,hits:res.hits}))
      console.log(JSON.stringify({id:job.id,ok:true,proposals:res.frames.length}))
   }catch(e){console.log(JSON.stringify({id:job.id,ok:false,error:String(e)}))}
}
