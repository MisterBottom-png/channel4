/** Per-model renderer cost with local-only playback buffers. Measure
 * private KiB and CPU on separate worker processes, without downloading
 * anything. A mobile viewport is a software proxy only. */
import {readFileSync as file,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright'
import {brotliCompressSync,gzipSync} from 'node:zlib'
import {sha,seal} from '../../inputs.mjs'
import {locked} from './registration.mjs'

const now=()=>performance.now()
function readPID(pid,fast=false){
 // Distinguish shared pages from private process memory. Prefer PSS.
 const kb=(s,key)=>Number(s.match(new RegExp('^'+key+':\\s+(\\d+)','m'))?.[1]??NaN)
 try{
   if(fast)return {rss:kb(file('/proc/'+pid+'/status','utf8'),'VmRSS')}
   const data=file('/proc/'+pid+'/smaps_rollup','utf8')
   return {rss:kb(data,'Rss'),private:kb(data,'Private_Clean')+kb(data,'Private_Dirty'),pss:kb(data,'Pss')}
 }catch{
   try{return {rss:kb(file('/proc/'+pid+'/status','utf8'),'VmRSS')}}catch{return null}
 }
}
function snap(list){
 const rows=list.map(({id,type})=>({id,type,...readPID(id,type!=='renderer')}))
 return Object.fromEntries(['renderer','all'].map(tag=>{
   const live=rows.filter(r=>tag==='all'||r.type==='renderer')
   const totals={}
   for(const key of ['rss','private','pss'])if(live.length&&live.every(r=>Number.isFinite(r[key])))
    totals[key]=live.reduce((s,r)=>s+r[key],0)
   return [tag,totals]
 }))
}
function begin(processes){
 const started=now()
 const first=snap(processes),peak=structuredClone(first)
 let captures=1,gap=0,last=started
 function sample(){
   const stamp=now(),v=snap(processes)
   gap=Math.max(gap,stamp-last);last=stamp
   captures++
   for(const tag of ['renderer','all'])for(const [k,q] of Object.entries(v[tag]))
     peak[tag][k]=Math.max(peak[tag][k]??0,q)
   return v
 }
 const id=setInterval(sample,50)
 return ()=>{clearInterval(id);return {first,peak,final:sample(),captures,gap,elapsed:now()-started}}
}

const [track,out,passes='3',cycles='2',mode='phone-worker']=process.argv.slice(2)
assert(['phone-worker','main','slow-main','desktop-worker'].includes(mode))
const mobile=mode!=='desktop-worker',worker=mode.endsWith('worker')
const {t6,model,spec,lock}=locked()
const methods={base:t6,test:model}
const entry=fileURLToPath(new URL('./bench.ts',import.meta.url))
const built=await build({configFile:false,logLevel:'error',build:{lib:{entry,name:'PulseIsolate',formats:['iife']},
  write:false,cssCodeSplit:false,target:'es2022'}})
const output=(Array.isArray(built)?built:[built]).flatMap(b=>b.output.filter(o=>o.type==='chunk'))
assert.equal(output.length,1)
const {code}=output[0]
const program=Buffer.from(code)
const payload=Buffer.from(JSON.stringify(methods.test)+'\n')
assert.equal(sha(payload),spec.sha)
const size=b=>({bytes:b.length,brotli:brotliCompressSync(b).byteLength,gzip:gzipSync(b,{level:9}).byteLength})
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage','--enable-precise-memory-info','--disable-background-networking']})
const host=await browser.newBrowserCDPSession()
const samples=async()=>(await host.send('SystemInfo.getProcessInfo')).processInfo
const result={source:sha(file(track)),code:sha(code),browser:browser.version(),protocol:sha(file(new URL(import.meta.url))),
              primary:spec.name,mode,lock,registry:spec.sha,program:size(program),payload:size(payload),cases:[]}
try{
   const canonical={}
   const ids=Object.keys(methods)
   for(let pass=0;pass<Number(cycles);pass++){
     for(const name of pass%2?[...ids].reverse():ids){
        const context=await browser.newContext({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:393,height:873}:{width:1280,height:800}})
        const page=await context.newPage()
        const requests=[],exceptions=[]
        page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.resourceType())})
        page.on('pageerror',e=>exceptions.push(String(e.message)))
        await page.setContent('<input type=file>')
        await page.setInputFiles('input',track,{timeout:180000})
        if(!worker)await page.addScriptTag({content:code})
        const audio=await page.evaluate(async({code,model,variant,useWorker})=>{
            const f=document.querySelector('input').files[0]
            const ctx=new OfflineAudioContext(2,48000,48000)
            const a=await ctx.decodeAudioData(await f.arrayBuffer())
            if(a.sampleRate!==48000)throw Error('Incorrect sample clock')
            const left=a.getChannelData(0).slice(),right=a.getChannelData(a.numberOfChannels-1).slice()
            if(!useWorker){
               window.ask=async x=>window.runLocalTrial(x)
               if(await window.ask({model,variant,audio:{left,right}})!=="ready")throw Error("Main thread initialization")
               return {frames:a.length,channels:a.numberOfChannels,rate:a.sampleRate}
            }
            const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
            const worker=new Worker(url)
            window.ask=(x,list=[])=>new Promise((ok,fail)=>{
                worker.onmessage=e=>ok(e.data)
                worker.onerror=()=>fail(Error('Component worker failure'))
                worker.postMessage(x,list)
            })
            if(await window.ask({model,variant,audio:{left,right}},[left.buffer,right.buffer])!=='ready')
                throw Error('Could not load a static worker')
            URL.revokeObjectURL(url)
            return {frames:a.length,channels:a.numberOfChannels,rate:a.sampleRate}
        },{code,model:methods[name],variant:name,useWorker:worker})
        const cdp=await context.newCDPSession(page)
        if(mode==='slow-main')await cdp.send('Emulation.setCPUThrottlingRate',{rate:3})
        await cdp.send('HeapProfiler.collectGarbage')
        const rows=[]
        for(let i=0;i<Number(passes);i++){
           const base=await samples()
           const start=now(),stop=begin(base)
           let sample,memory
           try{sample=await page.evaluate(()=>window.ask('go'))}finally{memory=stop()}
           const elapsed=now()-start
           const after=await samples()
           const renderer=after.filter(p=>p.type==='renderer')
           const before=base.filter(p=>p.type==='renderer')
           assert.deepEqual(renderer.map(p=>p.id).sort(),before.map(p=>p.id).sort())
           const cpu=renderer.reduce((s,p)=>s+1000*(p.cpuTime-before.find(u=>u.id===p.id).cpuTime),0)
           assert.ok(cpu>=0)
           canonical.clock??=sample.clock
           assert.equal(sample.clock,canonical.clock)
           assert.equal(sample.events,sample.typed.reduce((a,b)=>a+b,0))
           canonical.baseline??=sample.reference
           assert.equal(sample.reference,canonical.baseline)
           canonical[name]??=sample.digest
           assert.equal(sample.digest,canonical[name])
           const delta=(key)=>memory.first.renderer[key]==null?null:memory.peak.renderer[key]-memory.first.renderer[key]
           const row={...sample,cold:!i,cpu,memory,elapsed,rssIncrement:delta('rss'),privateIncrement:delta('private')}
           rows.push(row)
           console.log(pass,name,i,sample.events,Math.round(sample.wall),Math.round(cpu),row.privateIncrement)
        }
        assert.deepEqual(requests,[])
        assert.deepEqual(exceptions,[])
        result.cases.push({pass,name,audio,requests:requests.length,rows})
        await context.close()
     }
   }
   assert.equal(locked().lock,lock)
   seal(out,result)
}finally{await browser.close()}
