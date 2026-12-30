/** Score a private manifest of explicitly authorized local files. This
 * step never accepts a path to reference data. Do not print raw errors. */
import {build} from 'vite'
import {chromium} from 'playwright'
import {existsSync,readFileSync as file} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {sha,seal} from './inputs.mjs'
import {local,manifest} from './fresh-manifest.mjs'
const [root,inputs,list,dest,mode='hybrid']=process.argv.slice(2)
assert.ok(root&&inputs&&list&&dest&&!existsSync(dest)&&['hybrid','quick'].includes(mode))
const raw=file(list)
const plan=manifest(JSON.parse(raw))
const entry=fileURLToPath(new URL('./fresh.ts',import.meta.url))
const out=await build({root:resolve(root),configFile:false,logLevel:'error',resolve:{alias:[
 {find:'@subject',replacement:resolve(root,'src')}]},build:{target:'es2022',write:false,lib:{entry,formats:['es']}}})
const code=(Array.isArray(out)?out:[out]).flatMap(b=>b.output).find(x=>x.isEntry).code
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=plan.rows.length?await chromium.launch({executablePath,args:['--disable-dev-shm-usage','--disable-background-networking']}):null
const predictions=[],calls=[]
try{
 for(const r of plan.rows){
   const context=await browser.newContext({offline:true,serviceWorkers:'block'})
   try{
     let path
     try{path=local(inputs,r.path,r.audio)}catch{throw Error('Missing, changed or invalid input for '+r.id)}
     await context.route(/^https?:/i,route=>{calls.push('http');return route.abort()})
     await context.routeWebSocket(/^wss?:/i,w=>{calls.push('websocket');w.close()})
     const page=await context.newPage()
     await page.setContent('<input type="file">')
     await page.addScriptTag({type:'module',content:code})
     await page.waitForFunction(()=>typeof window.predict==='function')
     await page.setInputFiles('input',path)
     try{
       const y=JSON.parse(await page.evaluate(light=>window.predict(light),mode==='quick'))
       assert.ok(y.duration>0&&Math.abs(y.duration-y.samples/48000)<.001)
       predictions.push({id:r.id,...y})
       console.log(r.id,y.hybrid?'hybrid':'acoustic')
     }catch{
       predictions.push({id:r.id,failed:true})
       console.log(r.id,'failed')
     }
     assert.deepEqual(calls,[])
   }finally{await context.close()}
 }
 const report={version:1,subject:sha(code),mode,driver:sha(file(entry)),lock:sha(file(new URL(import.meta.url))),
   plan:sha(raw),browser:browser?.version()??null,calls,predictions}
 seal(dest,report)
 if(predictions.some(v=>v.failed))process.exitCode=2
}finally{await browser?.close()}
