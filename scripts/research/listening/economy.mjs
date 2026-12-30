/** Paired cold/warm imports of the actual offline pipeline. No server.
 * CPU and memory are for isolated Linux Chromium processes, without WebGL.
 * The separate packaged-game check includes renderer and audio startup. */
import {strict as assert} from 'node:assert'
import {build} from 'vite'
import {chromium} from 'playwright'
import {readFileSync as file,existsSync,mkdtempSync,writeFileSync as save,mkdirSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir,cpus} from 'node:os'
import {fileURLToPath} from 'node:url'
import {join,resolve,basename} from 'node:path'
import {seal,sha} from './inputs.mjs'
const entry=fileURLToPath(new URL('./economy.ts',import.meta.url))
const now=()=>performance.now()

// Mark only the worker copy in the measurement build. No path, parameter
// or calculation is replaced. Record timestamps on both versions.
function watches(){
 return {name:'watch-music',enforce:'pre',transform(src,id){
   const path=id.split('?')[0]
   if(!path.endsWith('.ts'))return
   if(path.endsWith('/beat.worker.ts')&&!src.includes('inference:')){
     return src.replace('if(data.files)predict=', 'const begin=performance.now(); if(data.files)predict=')
       .replace('const {beat,bar}=predict(', 'const ready=performance.now(); const {beat,bar}=predict(')
       .replace('postMessage({beat,bar}', 'postMessage({beat,bar,init:ready-begin,inference:performance.now()-ready}')
   }
   const marks={
    'analysis.ts':[['features',/const f=(?:yield\* stage\(featureSteps|features)\(/],['layers',/const \{expressive,sound\}=/],
      ['pulse',/const raw=/],['join',/return \{f,expressive,sound,raw\}/],['decode',/const (?:choice=choosePulse|\{pulse:p,)/],['context',/const c=context\(/],
      ['bars',/const (?:m=measures|\{p,m,timing,rests,decisions\}=)/],['form',/const (?:s=structure|\{s,story\}=)/]],
    'prepare.ts':[['plan',/const first=terrain\(/]],
    'layers.ts':[['strands',/const strands=field/],['activity',/const bassLevel=/],['harmony',/const chords=harmony/],
       ['hits',/const transients=yield/],['timbre',/const posterior=field/],['parts',/const parts=yield/]],
    'interpret.ts':[['recurrence',/const recurrence=yield/],['head',/const proposal=override/],
       ['sections',/const cycles=rotations/],['narrative',/const narrative=yield/],['chapters',/if\(layers.parts\)narrative.chapters=/],
       ['events',/const events=yield/]],
    'analyzer.worker.ts':[['done',/self.postMessage\((?:\{id,chart\}|chart),/]]
   }
   const list=marks[basename(path)]
   if(!path.includes('/src/')||!list)return
   for(const [name,re] of list)src=src.replace(re,v=>';(globalThis.__spans??=[]).push(["'+name+'",performance.now()]);'+v)
   if(path.endsWith('/analyzer.worker.ts'))src=src.replace('self.postMessage({id,chart},','self.postMessage({id,chart,__spans:globalThis.__spans},')
      .replace('self.postMessage(chart,','chart.__spans=globalThis.__spans;self.postMessage(chart,')
   return src
 }}
}
export async function subject(root){
 const out=await build({root,configFile:false,logLevel:'error',resolve:{alias:[
   {find:'@subject',replacement:resolve(root,'src')}]},worker:{plugins:()=>[watches()]},
   build:{target:'es2022',write:false,lib:{entry,formats:['es']}}})
 return (Array.isArray(out)?out:[out]).flatMap(b=>b.output).find(x=>x.isEntry).code
}
function clicks(duration,rate){
 const n=Math.round(duration*rate)
 const a=Buffer.alloc(44+4*n)
 a.write('RIFF',0);a.writeUInt32LE(a.length-8,4);a.write('WAVEfmt ',8)
 a.writeUInt32LE(16,16);a.writeUInt16LE(1,20);a.writeUInt16LE(2,22)
 a.writeUInt32LE(rate,24);a.writeUInt32LE(4*rate,28);a.writeUInt16LE(4,32);a.writeUInt16LE(16,34)
 a.write('data',36);a.writeUInt32LE(n*4,40)
 // Nonmusical calibration pulses and decorrelated low noise. Pauses,
 // rate drift, hard transients, different spectra and sustained partials.
 let seed=5015265,next=0,from=0,j=0
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 for(let i=0;i<n;i++){
   if(i>=next){from=next;next+=Math.round((.436+.11*Math.sin(.09*j))*rate);j++}
   const x=(i-from)/rate,k=(j%7?1:.56),band=j%4?670:87
   const v=j%61<3?0:k*(14500*Math.exp(-52*x)*Math.sin(2*Math.PI*band*x)+9500*Math.exp(-30*x)*noise()
      +2100*Math.sin(x*1938)*Math.exp(-4*x))
   a.writeInt16LE((v+260*noise())|0,44+4*i)
   a.writeInt16LE((v*(j%3?.86:-.9)+260*noise())|0,46+4*i)
 }
 return a
}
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
 const id=setInterval(sample,200)
 return ()=>{clearInterval(id);return {first,peak,final:sample(),captures,gap,elapsed:now()-started}}
}
async function bench(code,path,operations,device='desktop'){
 const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
 const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage','--enable-precise-memory-info','--disable-background-networking']})
 try{
   const phone=device!=='desktop'
   const context=await browser.newContext({offline:true,...phone?{isMobile:true,hasTouch:true,viewport:{width:393,height:873}}:{}})
   const page=await context.newPage()
   const cdp=await context.newCDPSession(page)
   const host=await browser.newBrowserCDPSession()
   const errors=[],requests=[]
   page.on('pageerror',()=>errors.push('page'))
   page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.resourceType())})
   await page.setContent('<!DOCTYPE html><body><input type="file"></body>')
   if(phone){
     await page.evaluate(ram=>{
       Object.defineProperty(navigator,'deviceMemory',{value:ram,configurable:true})
       Object.defineProperty(navigator,'hardwareConcurrency',{value:4,configurable:true})
     },device==='small'?2:4)
     if(device==='limited')await cdp.send('Emulation.setCPUThrottlingRate',{rate:3})
   }
   const origin=now()
   await page.addScriptTag({type:'module',content:code})
   await page.waitForFunction(()=>typeof window.measure==='function',undefined,{timeout:60000})
   const setup=now()-origin
   await page.setInputFiles('input',path,{timeout:60000})
   const info=await page.evaluate(()=>({cores:navigator.hardwareConcurrency,ram:navigator.deviceMemory??null,touch:navigator.maxTouchPoints}))
   const samples=async()=>(await host.send('SystemInfo.getProcessInfo')).processInfo
   const rows=[]
   for(const [n,flags] of operations.entries()){
     const base=await samples()
     const stop=begin(base)
     let observation,ram
     try{observation=await page.evaluate(flags=>window.measure(flags),flags)}finally{ram=stop()}
     const after=await samples()
     const cpu=after.map(q=>({type:q.type,ms:(q.cpuTime-(base.find(x=>x.id===q.id)?.cpuTime??q.cpuTime))*1000}))
     const result={cold:n===0,flags,observation,ram,cpu}
     console.log(n,flags,Math.round(observation.marks.control??observation.ended),observation.chart?.neural,
       observation.chart?.identity,observation.error??'-',ram.peak.renderer)
     rows.push(result)
   }
   const cleanup={}
   await page.setInputFiles('input',[])
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   cleanup.natural=snap(await samples())
   await cdp.send('HeapProfiler.collectGarbage')
   cleanup.collected=snap(await samples())
   assert.equal(requests.length,0)
   assert.equal(errors.length,0)
   return {device,info,version:browser.version(),setup,rows,cleanup}
 }finally{await browser.close()}
}
export const faults=[
 {lock:'stale'},{lock:'parser'},{lock:'failure'},{lock:'workers'},{lock:'wasm'},{lock:'weights'},{quick:true},{}
]
export const cancel=[
 {abort:'decoding'},{abort:'guide'},{abort:'network'},{abort:'worker'},{abort:'layers'},
 {abort:'plan'},{lock:'workers',abort:'layers'},{}
]
if(import.meta.main){
 const [baseline,out,source,mode='trial',iterations='1',device='desktop',order='both']=process.argv.slice(2)
 assert.ok(baseline&&out&&source)
 const roots={control:resolve(baseline),candidate:process.cwd()}
 const sides=order==='both'?['control','candidate']:[order]
 const dir=mkdtempSync(join(tmpdir(),'economy-'))
 const inputs={short:[15.27,48000],long:[617.3,16000],limit:[1371,12000],medium:'assets/neon-current.mp3'}
 const pattern=inputs[source]
 const path=typeof pattern==='object'?join(dir,'pulse.wav'):pattern||source
 if(Array.isArray(pattern))save(path,clicks(...pattern))
 const identity=sha(file(path))
 const commands={
   trial:[{}],extended:[{},{}],warm:[{},{},{},{},{},{}],fail:faults.map(f=>({...f,exercise:true})),
   cancel:cancel.map(f=>({...f,exercise:true})),quick:[{quick:true}],limit:[{}]
 }[mode]
 const sources={engine:sha(file(entry)),driver:sha(file(fileURLToPath(import.meta.url)))}
 const codes={}
 try{
   assert.ok(commands)
   mkdirSync(out,{recursive:true})
   for(const side of sides)codes[side]=await subject(roots[side])
   for(let i=0;i<Number(iterations);i++){
     for(const side of i%2?[...sides].reverse():sides){
       const dest=join(out,side+'-'+i+'.json')
       if(existsSync(dest))throw Error('Use a new folder for this benchmark')
       const code=codes[side]
       console.log(side,i,mode,device)
       const when=new Date().toISOString()
       const r=await bench(code,path,commands,device)
       const meta={...sources,bundle:sha(code),mode,side,i,identity,bytes:file(path).length,when,
         node:process.version,platform:process.platform,processor:cpus()[0]?.model}
       seal(dest,{meta,...r})
     }
   }
 }finally{
   if(Array.isArray(pattern)&&existsSync(path))unlinkSync(path)
   rmdirSync(dir)
 }
}
