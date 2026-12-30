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
import {fixed} from './lock6.mjs'
import {load} from './correction.ts'
import {lowPitch} from './low-pitch.ts'
import {patches} from '../ghost/patch.ts'
import {fields} from '../quiet/fields.ts'
import {pair} from '../metrics.mjs'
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
function test(root,library,shard,count){
 const {spec,lock,data}=fixed()
 const player=load(data.wire)
 const prior=join(root,'..','percussion')
 const former=join(root,'..','ghost','veto')
 const out=join(root,'veto')
 let cursor=0
 for(const mode of modes){
    const src=trials(prior,mode),input=unseal(src)
    const manifest=sha(file(src))
    for(const [i,t] of input.rows.entries()){
       if(cursor++%count!==shard)continue
       const dst=dest(out,mode,i)
       if(!existsSync(dst)){
          const path=source(library,mode,t)
          assert.equal(sha(file(path)),t.raw)
          const {a,b}=audio(path)
          const {pcm,air}=run(positionedInput(a,b))
          assert.equal(sha(pcm),t.pcm)
          const now=performance.now(),seconds=pcm.length/12000
          const list=fields(pcm,12000,air)
          const hits=player.infer(list,seconds,()=>patches(a,b),undefined,player.pitchBank?lowPitch(pcm):undefined)
          const ms=performance.now()-now
          const ref=dest(former,mode,i),was=unseal(ref)
          assert.equal(was.lock,spec.lock)
          assert.equal(was.manifest,manifest)
          assert.equal(was.i,i)
          assert.equal(was.seconds,seconds)
          assert.equal(was.n,list.length)
          seal(dst,{lock,mode,manifest,i,seconds,n:list.length,events:pack(hits),ms,prior:sha(file(ref))})
       }
       const row=unseal(dst)
       assert.equal(row.lock,lock)
       assert.equal(row.manifest,manifest)
       assert.equal(row.i,i)
       console.log(mode,i,Math.round(row.seconds),row.n,Math.round(row.ms))
    }
 }
 assert.equal(cursor,75)
}
const sum=v=>v.reduce((n,x)=>n+x,0)
const ids=[0,1,2]
const select=(ev,k)=>ev.filter(u=>u[0]===k).map(s=>s[1]).sort((a,b)=>a-b)
function compare(a,b,d){
 return ids.map(k=>{
    const ref=select(a,k),output=select(b,k)
    const shared=pair(ref,output,d/1000).matches.length
    return {base:ref.length,test:output.length,retained:shared,new:output.length-shared,removed:ref.length-shared}
 })
}
function score(root){
 const {spec,lock}=fixed()
 const old=join(root,'..','ghost','veto')
 const out=join(root,'veto'),rows=[]
 for(const mode of modes){
    const src=trials(join(root,'..','percussion'),mode),input=unseal(src)
    const manifest=sha(file(src))
    for(const [i] of input.rows.entries()){
       const current=dest(out,mode,i),prior=dest(old,mode,i)
       const now=unseal(current),ref=unseal(prior)
       assert.equal(now.prior,sha(file(prior)))
       assert.equal(now.lock,lock);assert.equal(ref.lock,spec.lock)
       for(const obs of [now,ref]){
          assert.equal(obs.i,i);assert.equal(obs.manifest,manifest)
          assert.equal(obs.mode,mode);assert.equal(obs.n,ref.n)
          assert.equal(obs.seconds,ref.seconds)
       }
       const by=Object.fromEntries([25,50].map(d=>[d,compare(ref.forecasts.next,now.events,d)]))
       rows.push({mode,i,seconds:now.seconds,n:now.n,base:ref.forecasts.next.length,test:now.events.length,
          by,current:sha(file(current)),prior:now.prior})
    }
 }
 assert.equal(rows.length,75)
 const groups={}
 for(const [mode,limit] of Object.entries({net:196,quartet:118,schubert:null,all:314})){
    const set=rows.filter(v=>mode==='all'||mode===v.mode)
    const seconds=sum(set.map(v=>v.seconds))
    const base=sum(set.map(v=>v.base)),test=sum(set.map(v=>v.test))
    const changes=Object.fromEntries([25,50].map(d=>[d,ids.map(k=>Object.fromEntries(
        Object.keys(set[0].by[d][k]).map(col=>[col,sum(set.map(v=>v.by[d][k][col]))]))) ]))
    const extra=set.filter(v=>v.test>v.base).map(v=>v.mode+'-'+(v.i+1))
    groups[mode]={n:set.length,base,test,limit,seconds,changes,increases:extra,
       decreases:set.filter(v=>v.test<v.base).length,rate:[base*60/seconds,test*60/seconds],pass:limit==null||test<=limit}
    console.log(mode,set.length,base,test,limit,extra.length)
 }
 assert.deepEqual(Object.values(groups).map(q=>q.base),[2,50,38,90])
 seal(join(root,'veto-score.json'),{lock,groups,rows})
}
if(import.meta.main){
 const [op,root,folder,a='0',b='1']=process.argv.slice(2)
 if(op==='score')score(root)
 else{
    assert.equal(op,'test')
    const n=Number(b),i=Number(a)
    assert(Number.isInteger(n)&&Number.isInteger(i)&&i>=0&&i<n)
    test(root,folder,i,n)
 }
}
