/** Regression-only replay. Archived PCM and T6 outcomes must be identical.
 * Keep score changes by recording and family even if net counts match. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,mkdirSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {sha,seal,unseal} from '../../inputs.mjs'
import {positionedInput} from '../../../../../src/music/spatial.ts'
import {run} from '../../../../../src/music/pass.ts'
import {pack} from '../../percussion/forecast.mjs'
import {fixed} from '../../triple/lock6.mjs'
import {locked} from './registration.mjs'
import {current} from './transfer.ts'
import {matches,movement} from '../matches.mjs'

const modes=['net','quartet','schubert'],ids=[0,1,2]
const out=(dst,m,i)=>join(dst,'negative',m+'-'+i+'.json')
function read(path){
   if(path.endsWith('.wav')){
      const raw=execFileSync('ffmpeg',['-nostdin','-v','error','-i',path,'-ar','48000','-ac','1','-f','f32le','pipe:1'],
                      {maxBuffer:768*1024*1024})
      const mono=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
      return [mono,mono]
   }
   const b=file(path)
   const z=new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
   const left=new Float32Array(z.length/2),right=left.slice()
   for(let j=0;j<left.length;j++){left[j]=z[j*2];right[j]=z[j*2+1]}
   return [left,right]
}
function* manifest(root){
   const {lock}=fixed()
   let slot=0
   for(const mode of modes){
      const f=join(root,'..','transferB-'+mode,'index.json')
      const index=unseal(f),hash=sha(file(f))
      for(const [i,t] of index.rows.entries()){
         const path=join(root,'veto',mode+'-'+i+'.json')
         const prior=unseal(path)
         assert.equal(prior.lock,lock)
         assert.equal(prior.i,i)
         assert.equal(prior.mode,mode)
         assert.equal(prior.manifest,hash)
         yield {slot:slot++,mode,i,t,prior,hash:sha(file(path))}
      }
   }
   assert.equal(slot,75)
}
function test(root,library,dest,shard,count){
   const {lock,model}=locked()
   mkdirSync(join(dest,'negative'),{recursive:true,mode:0o700})
   for(const {slot,mode,i,t,prior,hash} of manifest(root)){
      if(slot%count!==shard)continue
      const path=out(dest,mode,i)
      if(!existsSync(path)){
         const input=mode==='net'?join(library,mode,'pcm',t.id+'.f32'):join(library,mode,'waves',t.id+'.wav')
         assert.equal(sha(file(input)),t.raw)
         const [a,b]=read(input)
         const prep=run(positionedInput(a,b))
         assert.equal(sha(prep.pcm),t.pcm)
         const u=process.cpuUsage()
         const r=current(model,a,b,undefined,prep)
         const cost=process.cpuUsage(u)
         assert(!r.fallback)
         assert.equal(r.duration,prior.seconds)
         assert.equal(r.frames.length,prior.n)
         assert.deepEqual(pack(r.base),prior.events)
         seal(path,{lock,mode,i,prior:hash,hits:pack(r.hits),ms:r.wall,post:r.post,
              cpu:(cost.user+cost.system)/1000,peak:process.resourceUsage().maxRSS})
      }
      const row=unseal(path)
      assert.equal(row.prior,hash)
      assert.equal(row.lock,lock)
      console.log(slot,mode,i,Math.round(row.ms))
   }
}
function score(root,dest){
   const {lock}=locked()
   const results=[]
   for(const {mode,i,prior,hash} of manifest(root)){
      const r=unseal(out(dest,mode,i))
      assert.equal(r.lock,lock)
      assert.equal(r.prior,hash)
      assert.equal(r.i,i)
      assert.equal(r.mode,mode)
      const changes={}
      for(const d of [25,50]){
         const a=matches([],prior.events,d/1000),b=matches([],r.hits,d/1000)
         changes[d]=ids.map(k=>movement(a[k],b[k],d/1000))
      }
      const same=(v,w)=>v[0]===w[0]&&v[1]===w[1]
      const exact=ids.map(k=>({before:prior.events.filter(z=>z[0]===k).length,after:r.hits.filter(z=>z[0]===k).length,
          introduced:r.hits.filter(z=>z[0]===k&&!prior.events.some(w=>same(w,z))).length,
          removed:prior.events.filter(z=>z[0]===k&&!r.hits.some(w=>same(w,z))).length}))
      results.push({mode,i,seconds:prior.seconds,n:prior.n,T6:prior.events.length,next:r.hits.length,exact,changes,
           ms:r.ms,post:r.post,cpu:r.cpu,peak:r.peak})
   }
   assert.equal(results.length,75)
   assert.equal(results.reduce((s,q)=>s+q.T6,0),89)
   seal(join(dest,'negative.json'),{lock,results})
   for(const name of modes){
      const set=results.filter(s=>s.mode===name)
      const sum=f=>set.reduce((s,r)=>s+f(r),0)
      console.log(name,set.length,sum(r=>r.T6),sum(r=>r.next),sum(r=>Number(r.next>r.T6)))
   }
}
if(import.meta.main){
   const [op,root,library,dest,x='0',y='1']=process.argv.slice(2)
   if(op==='score')score(root,dest)
   else{
      assert(op==='test'&&Number.isInteger(+x)&&Number.isInteger(+y)&&+x>=0&&+x<+y)
      test(root,library,dest,+x,+y)
   }
}
