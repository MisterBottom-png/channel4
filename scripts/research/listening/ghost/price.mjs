/** Off-network Chromium component cost in an actual worker and on the
 * main thread. CDP throttling is deliberately applied to the latter only. */
import {readFileSync as file,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright'
import {sha,seal} from '../inputs.mjs'
import {decide,held,ready} from './nomination.mjs'
import {quantile} from '../metrics.mjs'

const [trial,track,out,repeat='5',...devices]=process.argv.slice(2)
const run=trial.split('|')
const spec=trial==='held'?held().spec:decide(...run)
const {data:model}=ready(spec)
const count=Number(repeat)
assert.ok(Number.isInteger(count)&&count>=1)
const entry=fileURLToPath(new URL('./price.ts',import.meta.url))
const built=await build({configFile:false,logLevel:'error',build:{lib:{entry,name:'PulseTest',formats:['iife']},
  write:false,cssCodeSplit:false,target:'es2022'}})
const outputs=(Array.isArray(built)?built:[built]).flatMap(b=>b.output.filter(o=>o.type==='chunk'))
assert.equal(outputs.length,1)
const {code}=outputs[0]
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage','--disable-background-networking']})
const result={source:sha(file(track)),code:sha(code),browser:browser.version(),protocol:sha(file(new URL(import.meta.url))),
              primary:spec.key,registry:spec.candidate.digest,count,cases:{}}
try{
   const canonical={}
   for(const mode of devices){
      const worker=mode.endsWith('worker'),limit=mode==='slow-main'
      const context=await browser.newContext({offline:true,isMobile:mode!=='desktop-worker',hasTouch:mode!=='desktop-worker',
                      viewport:mode==='desktop-worker'?{width:1280,height:800}:{width:393,height:873}})
      const requests=[],exceptions=[]
      const page=await context.newPage()
      page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.resourceType())})
      page.on('pageerror',()=>exceptions.push('script'))
      await page.setContent('<!doctype html><input type=file>')
      if(limit){
         const cdp=await context.newCDPSession(page)
         await cdp.send('Emulation.setCPUThrottlingRate',{rate:3})
      }
      await page.setInputFiles('input',track,{timeout:60000})
      if(!worker)await page.addScriptTag({content:code})
      const sample=await page.evaluate(async({code,worker,count,model})=>{
          const file=document.querySelector('input').files[0]
          const bytes=await file.arrayBuffer()
          const context=new OfflineAudioContext(2,48000,48000)
          const b=await context.decodeAudioData(bytes)
          const left=b.getChannelData(0).slice(),right=b.getChannelData(b.numberOfChannels-1).slice()
          if(!worker)return window.trial({left,right,count,model})
          const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
          const agent=new Worker(url)
          try{
              return await new Promise((ok,fail)=>{
                 agent.onmessage=e=>ok(e.data)
                 agent.onerror=()=>fail(Error('Offline worker failed'))
                 agent.postMessage({left,right,count,model},[left.buffer,right.buffer])
              })
          }finally{agent.terminate();URL.revokeObjectURL(url)}
      },{code,worker,count,model})
      assert.deepEqual(requests,[])
      assert.deepEqual(exceptions,[])
      assert.equal(sample.rows.length,3*(count+1))
      const report=[]
      for(let f=0;f<=2;f++){
         const series=sample.rows.filter(t=>t.flag===f)
         canonical[f]??=series[0].detailed
         assert.ok(series.every(t=>t.detailed===canonical[f]))
         const data={}
         for(const name of ['front','head','total']){
           const values=series.slice(1).map(t=>t[name])
           const median=quantile(values)
           data[name]={cold:series[0][name],median,p95:values.length>=20?quantile(values,.95):null,
                        max:Math.max(...values),perSecond:median/sample.seconds,
                        usPerCandidate:1000*median/sample.n}
         }
         report.push(data)
         console.log(mode,f,sample.n,series[0].calls,...['front','head','total'].map(k=>data[k].median.toFixed(3)),data.head.usPerCandidate.toFixed(2))
      }
      result.cases[mode]={worker,throttle:limit?3:1,requests:requests.length,...sample,report}
      await context.close()
   }
   seal(out,result)
}finally{await browser.close()}
