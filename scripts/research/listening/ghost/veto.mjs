/** Regression only. Each mixed negative performance has a held-out
 * content hash. No technique, section, genre or learned per-file offset.
 * Reproduce the older counts before claiming any change.
 */
import {strict as assert} from 'node:assert'
import {readFileSync as file,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {sha,seal,unseal} from '../inputs.mjs'
import {positionedInput} from '../../../../src/music/spatial.ts'
import {run} from '../../../../src/music/pass.ts'
import {pack} from '../percussion/forecast.mjs'
import {held} from './nomination.mjs'
import {detectorNames as names} from './replay.ts'
const modes=['net','quartet','schubert']
function audio(src){
 if(src.endsWith('.wav')){
   let raw
   try{
      raw=execFileSync('ffmpeg',['-nostdin','-v','error','-i',src,'-ar','48000','-ac','1','-f','f32le','pipe:1'],
                          {maxBuffer:768*1024*1024})
   }catch(e){throw Error('Local conversion failed '+e.code)}
   const a=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
   return {a,b:a}
 }
 const raw=file(src)
 const x=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
 const a=new Float32Array(x.length/2),b=a.slice()
 for(let i=0;i<a.length;i++){a[i]=x[2*i];b[i]=x[2*i+1]}
 return {a,b}
}
const trials=(root,mode)=>join(root,'..','transferB-'+mode,'index.json')
function source(library,mode,t){
 return mode==='net'?join(library,mode,'pcm',t.id+'.f32'):join(library,mode,'waves',t.id+'.wav')
}
const dest=(out,mode,i)=>join(out,mode+'-'+i+'.json')
function runOne(path,runners,t){
 assert.equal(sha(file(path)),t.raw)
 const {a,b}=audio(path)
 const {pcm,air}=run(positionedInput(a,b))
 assert.equal(sha(pcm),t.pcm)
 const {duration:seconds,total:n,front,rows}=runners.test(pcm,air,false,a,b)
 const forecasts=Object.fromEntries(rows.map(({id,events})=>[id,pack(events)]))
 return {seconds,n,front,forecasts,ms:rows.map(r=>r.cost)}
}
function test(root,library,out,shard,count){
 const {runners,lock}=held()
 let cursor=0
 for(const mode of modes){
    const src=trials(root,mode)
    const input=unseal(src)
    const manifest=sha(file(src))
    for(const [i,t] of input.rows.entries()){
       if(cursor++%count!==shard)continue
       const dst=dest(out,mode,i)
       if(!existsSync(dst)){
          const result=runOne(source(library,mode,t),runners,t)
          seal(dst,{lock,mode,manifest,i,...result})
       }
       const row=unseal(dst)
       assert.equal(row.lock,lock)
       assert.equal(row.manifest,manifest)
       assert.equal(row.i,i)
       console.log(mode,i,Math.round(row.seconds),row.n,Math.round(row.front))
    }
 }
 assert.equal(cursor,75)
}
const sum=v=>v.reduce((n,x)=>n+x,0)
const calls=z=>[0,1,2].map(k=>z.filter(t=>t[0]===k).length)
export function totals(rows){
 const groups={}
 for(const mode of [...modes,'all']){
    const items=rows.filter(r=>mode==='all'||mode===r.mode)
    const seconds=sum(items.map(t=>t.seconds))
    const result={}
    for(const name of names){
       const by=[0,1,2].map(k=>sum(items.map(t=>t.calls[name][k])))
       result[name]={by,count:sum(by),rate:60*sum(by)/seconds}
    }
    const change={}
    for(const name of ['old','reference']){
       const d=items.map(t=>sum(t.calls.next)-sum(t.calls[name]))
       change[name]={worse:d.filter(v=>v>0).length,tied:d.filter(v=>v===0).length,better:d.filter(v=>v<0).length}
    }
    groups[mode]={n:items.length,seconds,result,change}
 }
 return groups
}
function score(root,out,dst){
 const {lock}=held()
 const source=join(root,'classical.json')
 const control=unseal(source)
 const rows=[]
 for(const mode of modes){
    const src=trials(root,mode)
    const input=unseal(src)
    const manifest=sha(file(src))
    assert.equal(manifest,control.sources[mode])
    for(const [i] of input.rows.entries()){
       const forecast=dest(out,mode,i)
       const t=unseal(forecast)
       const base=control.rows[rows.length]
       assert.equal(t.lock,lock)
       assert.equal(t.manifest,manifest)
       assert.equal(t.seconds,base.seconds)
       assert.equal(t.n,base.n)
       assert(t.mode===mode&&base.mode===mode&&base.i===i&&t.i===i)
       const count=Object.fromEntries(names.map(k=>[k,calls(t.forecasts[k])]))
       assert.deepEqual(count.reference,base.total.candidate)
       assert.deepEqual(count.old,base.total.old)
       rows.push({mode,i,seconds:t.seconds,n:t.n,calls:count,forecast:sha(file(forecast))})
    }
 }
 assert.equal(rows.length,75)
 const groups=totals(rows)
 for(const [k,v] of Object.entries(groups))console.log(k,v.n,...names.map(id=>v.result[id].count),v.result.next.by.join('/'),v.change)
 assert.equal(groups.all.result.old.count,888)
 assert.equal(groups.all.result.reference.count,364)
 assert.equal(groups.quartet.result.reference.count,168)
 seal(dst,{lock,control:sha(file(source)),rows,groups})
}
if(import.meta.main){
 const [op,root,folder,target,a,b]=process.argv.slice(2)
 if(op==='score')score(root,folder,target)
 else{
    assert.equal(op,'test')
    const n=Number(b),i=Number(a)
    assert(Number.isInteger(n)&&Number.isInteger(i)&&i>=0&&i<n)
    test(root,folder,target,i,n)
 }
}
