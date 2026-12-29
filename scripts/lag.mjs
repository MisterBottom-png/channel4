/** Compare a native Web Audio decode against the local gapless FFmpeg
 * clock by matching the first few seconds of PCM. Output only timing
 * results, never waveform samples. */
import * as browsers from 'playwright'
import {existsSync,writeFileSync as save} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {basename} from 'node:path'
import { build } from 'vite'
const [engine,dest,...tracks]=process.argv.slice(2)
const type=browsers[engine]
const chrome=engine==='chromium'
const executablePath=chrome&&existsSync('/usr/bin/chromium')?'/usr/bin/chromium':type.executablePath()
const compiled=await build({configFile:false,logLevel:'error',build:{write:false,target:'es2022',lib:{name:'TimelineDecoder',entry:'src/music/mp3.ts',formats:['iife']}}})
const code=(Array.isArray(compiled)?compiled[0]:compiled).output.find(e=>e.isEntry).code
const b=await type.launch({headless:true,executablePath,timeout:180000,args:chrome?['--disable-dev-shm-usage']:[]})
const sampleRate=48000
const out={engine,browser:b.version(),sampleRate,tracks:{}}
function shift(x,y){
  let corr=-1,delay
  const run=(i,j,from,to,stride)=>{
    for(let d=i;d<=j;d++){
      let num=0,a=0,c=0
      for(let k=from;k<to;k+=stride){
        num+=x[k]*y[k+d]
        a+=x[k]*x[k]
        c+=y[k+d]*y[k+d]
      }
      const r=num/Math.sqrt(a*c+1e-14)
      if(r>corr){corr=r;delay=d}
    }
  }
  run(-4100,4100,5200,Math.min(x.length,y.length)-5200,137)
  const center=delay
  corr=-1
  run(center-5,center+5,5200,Math.min(x.length,y.length)-5200,1)
  return {samples:delay,ms:delay*1000/sampleRate,correlation:corr}
}
try{
  const c=await b.newContext()
  const origin='http://127.0.0.1:8438/'
  await c.route('**/*',r=>r.request().url()===origin?r.fulfill({status:200,body:'<!doctype html><input type=file>',contentType:'text/html'}):r.abort())
  const p=await c.newPage()
  p.setDefaultTimeout(180000)
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-120))})
  await p.goto(origin)
  await p.addScriptTag({content:code})
  for(const path of tracks){
    const src=execFileSync('ffmpeg',['-v','error','-i',path,'-t','4','-af','pan=mono|c0=c0','-ar',String(sampleRate),'-f','f32le','-'],{maxBuffer:2000000})
    const a=new Float32Array(src.buffer,src.byteOffset,src.byteLength/4)
    await p.setInputFiles('input',path)
    const key=basename(path)
    const item={}
    for(const mode of ['native','game']){
    const result=await p.evaluate(async ([rate,mode])=>{
      const f=document.querySelector('input').files[0],source=await f.arrayBuffer()
      const audio=new OfflineAudioContext(2,1,rate)
      const pcm=mode==='game'?await TimelineDecoder.decodeAudio(source):await audio.decodeAudioData(source)
      const channel=pcm.getChannelData(0).subarray(0,4*rate)
      const bytes=new Uint8Array(channel.buffer,channel.byteOffset,channel.byteLength)
      let s=''
      for(let i=0;i<bytes.length;i+=16000)s+=String.fromCharCode(...bytes.subarray(i,i+16000))
      return {duration:pcm.duration,frames:pcm.length,pcm:btoa(s)}
    },[sampleRate,mode])
    const z=Buffer.from(result.pcm,'base64')
    delete result.pcm
    result.offset=shift(a,new Float32Array(z.buffer,z.byteOffset,z.length/4))
    item[mode]=result
    console.log(key,mode,result.frames,result.offset.samples,result.offset.correlation.toFixed(5))
    }
    out.tracks[key]=item
    save(dest,JSON.stringify(out,null,2)+'\n')
  }
  for(const r of Object.values(out.tracks)){
    assert.ok(Math.abs(r.game.offset.samples)<=2)
    assert.ok(r.game.offset.correlation>.97)
  }
}finally{await b.close()}
