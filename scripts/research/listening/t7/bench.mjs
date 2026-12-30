/** Runtime, memory and Node/Chromium parity of the serialized file.
 * usage: [CHROMIUM_PATH=...] bench.mjs MODEL OUT; child: bench.mjs --child ARM MODEL SECONDS */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {fileURLToPath as local} from 'node:url'
import {program,trial,logits} from './bench-entry.ts'
const T6=JSON.parse(file(new URL('../triple/candidate.json',import.meta.url),'utf8')),median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]
const rss=()=>Number(file('/proc/self/status','utf8').match(/VmHWM:\s+(\d+)/)[1])
if(process.argv[2]==='--child'){
 const [arm,path,seconds]=process.argv.slice(3),{l,r}=program(+seconds),model=arm==='t6'?T6:new Uint8Array(file(path));globalThis.gc?.()
 const before=rss(),rows=[0,1,2,3].map(()=>trial(arm,model,l,r))
 console.log(JSON.stringify({cold:rows[0].ms,warm:median(rows.slice(1).map(x=>x.ms)),peakAddedMB:(rss()-before)/1024,events:rows[0].events,decisions:rows[0].decisions,display:rows[0].display,same:rows.every(x=>x.decisions===rows[0].decisions&&x.display.every((v,i)=>v===rows[0].display[i]))}))
}else{
 const {build}=await import('vite'),{chromium}=await import('playwright')
 const [path,out]=process.argv.slice(2),bytes=new Uint8Array(file(path)),seconds=180,result={seconds,bytes:bytes.length,node:{version:process.version},browser:{}}
 for(const arm of ['t6','t7'])result.node[arm]=JSON.parse(run(process.execPath,['--no-warnings','--expose-gc',local(import.meta.url),'--child',arm,path,String(seconds)],{encoding:'utf8',maxBuffer:1e8}))
 const built=await build({configFile:false,logLevel:'error',build:{lib:{entry:local(new URL('bench-entry.ts',import.meta.url)),name:'Trial',formats:['iife']},write:false,target:'es2022'}})
 const code=(Array.isArray(built)?built:[built]).flatMap(b=>b.output).find(o=>o.type==='chunk').code
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});result.browser.version=browser.version()
 try{
  const page=await browser.newPage(),requests=[];page.on('request',q=>{if(/^https?:/.test(q.url()))requests.push(q.url())})
  await page.setContent('<p>T7');await page.addScriptTag({content:code})
  for(const arm of ['t6','t7'])result.browser[arm]=await page.evaluate(({arm,model,seconds})=>{
   const {l,r}=Trial.program(seconds),m=arm==='t6'?model:new Uint8Array(model),rows=[0,1,2].map(()=>Trial.trial(arm,m,l,r))
   return {cold:rows[0].ms,warm:Math.min(rows[1].ms,rows[2].ms),events:rows[0].events,decisions:rows[0].decisions,display:rows[0].display,logits:arm==='t7'?Trial.logits(m,l,r):undefined}
  },{arm,model:arm==='t6'?T6:[...bytes],seconds})
  result.browser.requests=requests.length
 }finally{await browser.close()}
 const {l,r}=program(seconds)
 result.parity={...Object.fromEntries(['t6','t7'].map(a=>{const n=result.node[a],b=result.browser[a],worst=n.display.length===b.display.length?n.display.reduce((m,v,i)=>Math.max(m,Math.abs(v-b.display[i])),0):null;delete n.display;delete b.display;return [a,{decisions:n.decisions===b.decisions,worstDisplayDifference:worst}]})),logits:logits(bytes,l,r)===result.browser.t7.logits}
 save(out,JSON.stringify(result,null,1)+'\n');console.log(JSON.stringify(result,null,1))
}
