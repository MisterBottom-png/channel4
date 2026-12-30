/** Offline input preflight for the locked T6 detector. The PCM stays in the
 * isolated browser process. The output contains checks and counts only. */
import {strict as assert} from 'node:assert'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright'
import {fixed} from '../triple/lock6.mjs'
import {sha} from '../inputs.mjs'
const {data,spec,lock}=fixed()
const expected=JSON.parse(gunzipSync(readFileSync('reports/listening-3.4/scores/browser.json.gz')))
assert.equal(expected.lock,lock)
const entry=fileURLToPath(new URL('../triple/bench6.ts',import.meta.url))
const output=await build({configFile:false,logLevel:'error',build:{lib:{entry,name:'PulseIsolate',formats:['iife']},
  write:false,cssCodeSplit:false,target:'es2022'}})
const programs=[output].flat().flatMap(v=>v.output.filter(o=>o.type==='chunk'))
assert.equal(programs.length,1)
const code=programs[0].code
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage','--disable-background-networking']})
const result={detector:spec.digest,bytes:spec.bytes,browser:browser.version(),program:sha(code),trials:[]}
try{
   for(const track of ['afterglow','iron-tide']){
      const input='assets/'+track+'.mp3'
      const original=Object.values(expected.observations).find(x=>x.source===sha(readFileSync(input)))
      assert(original)
      const ref=original.cases.find(c=>c.name==='test').rows[0]
      const context=await browser.newContext({offline:true})
      const page=await context.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(String(e.message)))
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.resourceType())})
      await page.setContent('<input type=file>')
      await page.setInputFiles('input',input)
      const check=await page.evaluate(async({code,model})=>{
          const ctx=new OfflineAudioContext(2,48000,48000)
          const local=document.querySelector('input').files[0]
          const a=await ctx.decodeAudioData(await local.arrayBuffer())
          const channels=a.numberOfChannels,rate=a.sampleRate,n=a.length
          const source=Array.from({length:channels},(_,i)=>a.getChannelData(i))
          // Encode the decoded stream without quantization. No audio leaves this context.
          const header=44,len=n*4*channels
          const wav=new ArrayBuffer(header+len),bytes=new DataView(wav)
          function ascii(j,s){for(let i=0;i<s.length;i++)bytes.setUint8(j+i,s.charCodeAt(i))}
          const u32=(j,v)=>bytes.setUint32(j,v,true),u16=(j,v)=>bytes.setUint16(j,v,true)
          ascii(0,'RIFF');u32(4,len+36);ascii(8,'WAVEfmt ');u32(16,16);u16(20,3);u16(22,channels)
          u32(24,rate);u32(28,rate*4*channels);u16(32,4*channels);u16(34,32);ascii(36,'data');u32(40,len)
          let pos=header
          for(let j=0;j<n;j++)for(const samples of source){
            bytes.setFloat32(pos,samples[j],true);pos+=4
          }
          const blob=new File([wav],'roundtrip.wav',{type:'audio/wav'})
          const b=await ctx.decodeAudioData(await blob.arrayBuffer())
          if(b.length!==n||b.sampleRate!==rate||b.numberOfChannels!==channels)throw Error('WAV metadata mismatch')
          let error=0,different=0,peak=0
          for(let k=0;k<channels;k++){
             const rebuilt=b.getChannelData(k),input=source[k]
             for(let j=0;j<n;j++){
                error=Math.max(error,Math.abs(rebuilt[j]-input[j]))
                different+=Number(rebuilt[j]!==input[j])
                peak=Math.max(peak,Math.abs(rebuilt[j]))
             }
          }
          const left=b.getChannelData(0).slice(),right=b.getChannelData(channels-1).slice()
          const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
          const worker=new Worker(url)
          const send=(v,transfers=[])=>new Promise((resolve,reject)=>{
             worker.onmessage=e=>resolve(e.data)
             worker.onerror=e=>reject(Error(e.message))
             worker.postMessage(v,transfers)
          })
          if(await send({model,variant:'test',audio:{left,right}},[left.buffer,right.buffer])!=='ready')throw Error('init')
          URL.revokeObjectURL(url)
          const {clock,digest,typed,events,count}=await send('go')
          worker.terminate()
          return {channels,rate,frames:n,wavBytes:blob.size,peak,error,different,clock,digest,typed,events,count}
      },{code,model:data.wire})
      await context.close()
      assert.deepEqual(errors,[])
      assert.equal(check.rate,48000)
      assert.equal(check.wavBytes,44+4*check.channels*check.frames)
      assert.equal(check.error,0)
      assert.equal(check.different,0)
      assert(Number.isFinite(check.peak)&&check.peak>.01)
      for(const field of ['digest','clock','typed','events','count'])assert.deepEqual(check[field],ref[field])
      result.trials.push({track,...check,network:0})
      console.log(track,check.frames,check.different,check.count,check.typed,check.events,'identical')
   }
}finally{await browser.close()}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n')
