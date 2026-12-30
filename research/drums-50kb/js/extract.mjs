/** Decode audio files with ffmpeg (48 kHz), run T6 and save hits, scores and features.
 * Usage: node extract.mjs JOBS.json OUTDIR [SHARD COUNT]
 * JOBS.json = [{"id":"mdb/drum_only/Rock","path":"/abs/file.wav","mono":false}, ...]
 * Writes OUTDIR/<id>.json (hits, cutoffs, counts), .frames.i32, .p.f32 (3 per proposal)
 * and .x.f32 (361 per proposal). Stereo files use left and right; "mono":true forces a mid downmix. */
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {runT6} from './t6.mjs'

const [jobsFile,out,shard='0',count='1']=process.argv.slice(2)
const jobs=JSON.parse(readFileSync(jobsFile,'utf8'))
function channels(path){
   const r=spawnSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries','stream=channels','-of','csv=p=0',path],{encoding:'utf8'})
   return parseInt(r.stdout.trim(),10)||1
}
export function decode(path,mono=false,start,duration,raw){
   if(raw){ // raw = number of channels of a ready 48 kHz float32 file
      const b=readFileSync(path),a=new Float32Array(b.buffer,b.byteOffset,b.byteLength>>2)
      if(raw===1)return [Float32Array.from(a)]
      const n=a.length>>1,l=new Float32Array(n),rr=new Float32Array(n)
      for(let i=0;i<n;i++){l[i]=a[2*i];rr[i]=a[2*i+1]}
      return [l,rr]
   }
   const ch=mono?1:Math.min(2,channels(path))
   const args=['-nostdin','-v','error']
   if(start!=null)args.push('-ss',String(start))
   if(duration!=null)args.push('-t',String(duration))
   args.push('-i',path,'-f','f32le','-ac',String(ch),'-ar','48000','-')
   const r=spawnSync('ffmpeg',args,{maxBuffer:2**31-1})
   if(r.status!==0)throw new Error('ffmpeg failed: '+path+' '+r.stderr)
   const a=new Float32Array(r.stdout.buffer,r.stdout.byteOffset,r.stdout.byteLength>>2)
   if(ch===1)return [Float32Array.from(a)]
   const n=a.length>>1,l=new Float32Array(n),rr=new Float32Array(n)
   for(let i=0;i<n;i++){l[i]=a[2*i];rr[i]=a[2*i+1]}
   return [l,rr]
}
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
for(const [i,job] of jobs.entries()){
   if(i%Number(count)!==Number(shard))continue
   const base=join(out,job.id)
   if(existsSync(base+'.json'))continue
   const t=Date.now()
   const [l,r]=decode(job.path,job.mono,job.start,job.duration,job.raw)
   const res=runT6(l,r??l)
   mkdirSync(dirname(base),{recursive:true})
   writeFileSync(base+'.frames.i32',raw(res.frames))
   writeFileSync(base+'.p.f32',raw(res.probs))
   writeFileSync(base+'.x.f32',raw(res.x))
   writeFileSync(base+'.json',JSON.stringify({id:job.id,path:job.path,channels:r?2:1,duration:res.duration,
      proposals:res.frames.length,cuts:res.cuts,hits:res.hits}))
   console.log(job.id,res.duration.toFixed(1)+'s',res.frames.length,'proposals',
      Object.values(res.hits).map(v=>v.length).join('/'),((Date.now()-t)/1000).toFixed(1)+'s')
}
