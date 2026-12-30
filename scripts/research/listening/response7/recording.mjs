/** Local offline recording audit. Private trial files contain timestamps.
 * Publish only the identifier-free aggregate console output.
 */
import {strict as assert} from 'node:assert'
import {existsSync,readFileSync as file} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright'
import {fixed} from '../triple/lock6.mjs'
import {seal,sha} from '../inputs.mjs'
import {coincidences} from './matches.mjs'
import {pack} from '../percussion/forecast.mjs'
export async function make(entryName){
   const entry=fileURLToPath(new URL(entryName,import.meta.url))
   const built=await build({configFile:false,logLevel:'error',build:{lib:{entry,name:'PulseIsolate',formats:['iife']},
            write:false,cssCodeSplit:false,target:'es2022'}})
   const output=[built].flat().flatMap(v=>v.output.filter(o=>o.type==='chunk'))
   assert.equal(output.length,1)
   return output[0].code
}
export async function browser(){
   const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
   return chromium.launch({executablePath,args:['--disable-dev-shm-usage','--enable-precise-memory-info','--disable-background-networking']})
}
export async function audit(input,entry,model,path){
   const api=await make(entry)
   const ctx=await browser()
   try{
      const browser=ctx.version()
      const context=await ctx.newContext({offline:true})
      const page=await context.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(String(e.message)))
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.resourceType())})
      await page.setContent('<input type=file>')
      await page.setInputFiles('input',input,{timeout:120000})
      await page.addScriptTag({content:api})
      const t=await page.evaluate(async({api,model})=>{
          const ctx=new OfflineAudioContext(2,48000,48000)
          const local=document.querySelector('input').files[0]
          const a=await ctx.decodeAudioData(await local.arrayBuffer())
          const rate=a.sampleRate,n=a.length,channels=a.numberOfChannels
          const left=a.getChannelData(0),right=a.getChannelData(channels-1)
          const go=function go(model,left,right){
              const {hits,base,frames,fallback,wall,prepare,proposals,decode,post}=PulseIsolate.local(model,left,right)
              if(fallback)throw Error('Correction fallback')
              return {frames:frames.length,base,hits,cost:{wall,prepare,proposals,decode,post}}
          }
          const str=api+'\nself.onmessage=e=>self.postMessage(('+go.toString()+')(...e.data))'
          const url=URL.createObjectURL(new Blob([str],{type:'text/javascript'}))
          const worker=new Worker(url)
          const main=go(model,left,right)
          const other=await new Promise((resolve,reject)=>{
              worker.onmessage=e=>resolve(e.data)
              worker.onerror=e=>reject(Error(e.message))
              const x=left.slice(),y=right.slice()
              worker.postMessage([model,x,y],[x.buffer,y.buffer])
          })
          worker.terminate()
          URL.revokeObjectURL(url)
          if(main.frames!==other.frames||JSON.stringify(main.base)!==JSON.stringify(other.base)||
              JSON.stringify(main.hits)!==JSON.stringify(other.hits))throw Error('Thread disagreement')
          return {rate,n,channels,...main,worker:other.cost}
      },{api,model})
      assert.equal(t.rate,48000)
      assert.deepEqual(errors,[])
      await context.close()
      const q=pack(t.hits),base=pack(t.base)
      const info={network:0,parity:true,seconds:t.n/t.rate,channels:t.channels,candidates:t.frames,
        events:q.length,...coincidences(q)}
      console.log(JSON.stringify(info))
      seal(path,{info,browser,source:sha(file(input)),program:sha(api),model:sha(JSON.stringify(model)+'\n'),
         rate:t.rate,n:t.n,base,observed:q,main:t.cost,worker:t.worker})
   }finally{await ctx.close()}
}
if(import.meta.main){
    const [input,path,entry='./local.ts',model]=process.argv.slice(2)
    const {data}=fixed()
    await audit(input,entry,model?JSON.parse(file(model)):data.wire,path)
}
