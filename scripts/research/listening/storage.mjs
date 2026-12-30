/** Exercise the real packaged worker and opt-in UI on a disposable origin.
 * A small same-directory document hosts the installer for lifecycle
 * control. Reload after storage loss navigates to the actual game. */
import * as engines from 'playwright'
import {createServer} from 'node:http'
import {readFileSync as file,readdirSync as ls,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {extname,join,resolve} from 'node:path'
import {sha,seal} from './inputs.mjs'
const [path,target]=process.argv.slice(2)
assert.ok(path&&target&&!existsSync(target))
const root=resolve(path),engine=process.env.TEST_ENGINE||'chromium'
const opts=engine==='chromium'?{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-networking'],
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)}:
  {executablePath:engines[engine].executablePath(),...(engine==='firefox'?{firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.webrender.software':true}}:{})}
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json',
  '.bin':'application/octet-stream','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.mp3':'audio/mpeg','.glb':'model/gltf-binary','.svg':'image/svg+xml','.webp':'image/webp'}
const assets=ls(join(root,'assets'))
const driver=assets.find(k=>k.startsWith('offline-')&&k.endsWith('.js'))
const victim=assets.find(k=>k.startsWith('small0-b'))
const originFiles=new Map([['/s/','index.html'],['/s/sundrift-sw.js','sundrift-sw.js'],...assets.map(f=>['/s/assets/'+f,'assets/'+f])])
const headers=Object.fromEntries(file('_headers','utf8').split('\n').filter(l=>l.startsWith('  ')&&!l.includes('Cache-Control')).map(l=>[l.slice(2,l.indexOf(':')),l.slice(l.indexOf(':')+2)]))
const html='<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><div id="overlay" data-type="music"></div><p id="notice"></p>'+file('offline/option.html','utf8')+
  '<script defer src="./assets/'+driver+'"></script>'
let version=1,interrupt=false,requests=0,probes=0,faults=0,closed=false
const extra=[]
const http=createServer((req,res)=>{
 if(req.url==='/s/check.html'){
   res.writeHead(200,{...headers,'Content-Type':mime['.html']});res.end(html);return
 }
 const name=originFiles.get(req.url)
 if(!name||req.method!=='GET'){extra.push('unexpected local request');res.writeHead(404);res.end();return}
 let data=file(join(root,name))
 if(name==='sundrift-sw.js'){
   probes++
   if(version===2)data=data.toString().replace(/const store=prefix\+'[\da-f]+'/, "const store=prefix+'update-two'")
 }else if(closed){
   extra.push('miss at transport '+name);res.writeHead(503);res.end();return
 }else requests++
 if(interrupt&&name.endsWith(victim)){faults++;res.destroy();return}
 res.writeHead(200,{...headers,'Content-Type':mime[extname(name)],'Cache-Control':'no-store'})
 res.end(data)
})
const browser=await engines[engine].launch({headless:true,timeout:180000,...opts})
try{
 await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
 const url='http://127.0.0.1:'+http.address().port+'/s/'
 const c=await browser.newContext({viewport:{width:390,height:785},reducedMotion:'reduce'})
 c.setDefaultTimeout(155000)
 c.on('request',req=>{
  if(/^https?:/.test(req.url())&&!req.url().startsWith(url))extra.push('external')
 })
 const attach=async()=>{
   const p=await c.newPage()
   p.on('pageerror',()=>extra.push('page error'))
   return p
 }
 const list=async p=>p.evaluate(async()=>Promise.all((await caches.keys()).filter(k=>k.startsWith('sundrift-static-v1/')).map(async key=>({key,n:(await (await caches.open(key)).keys()).length}))))
 const evict=async(p,equalCount=false)=>p.evaluate(async({key,victim,equalCount})=>{
   const cache=await caches.open(key)
   if(!await cache.delete('./assets/'+victim))throw Error('Missing fixture')
   if(equalCount)await cache.put('./obsolete',new Response('wrong file'))
 },{key:(await list(p))[0].key,victim,equalCount})
 const p=await attach()
 const screen=async(page,s)=>page.waitForSelector('#offline-copy[data-state="'+s+'"]')
 const button='#offline-button'
 await p.goto(url+'check.html')
 await screen(p,'new')
 await p.evaluate(()=>{
   const sw=navigator.serviceWorker
   Object.defineProperty(sw,'register',{configurable:true,value:()=>Promise.reject(new DOMException('Denied','SecurityError'))})
 })
 await p.click(button)
 await p.waitForFunction(()=>document.querySelector('#offline-button')?.textContent==='Retry')
 assert.deepEqual(await list(p),[])
 await p.evaluate(()=>{delete navigator.serviceWorker.register})
 await p.click(button)
 await screen(p,'saved')
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
 const list1=await list(p)
 assert.equal(list1.length,1)
 assert.equal(list1[0].n,1+assets.length)
 console.log('Denied registration recovered. Installed',list1[0].n)
 const update=async()=>p.evaluate(async()=>{
   const reg=await navigator.serviceWorker.getRegistration()
   const changing=new Promise(resolve=>{
     reg.addEventListener('updatefound',()=>{
       const w=reg.installing
       function check(){if(['redundant','installed','activated'].includes(w.state))resolve(w.state)}
       w.addEventListener('statechange',check)
       check()
     },{once:true})
   })
   await reg.update()
   return await changing
 })
 version=2
 interrupt=true
 assert.equal(await update(),'redundant')
 assert.ok(faults>0)
 assert.deepEqual(await list(p),list1)
 interrupt=false
 assert.equal(await update(),'installed')
 const list2=await list(p)
 assert.equal(list2.length,2)
 assert.ok(list2.every(x=>x.n===list1[0].n))
 const old=await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration()
   return !!r.waiting&&r.active===navigator.serviceWorker.controller})
 assert.equal(old,true)
 closed=true
 const bytes=await p.evaluate(async name=>{
   const resp=await fetch('./assets/'+name,{headers:{Range:'bytes=2-9'}})
   return [resp.status,...new Uint8Array(await resp.arrayBuffer())]
 },victim)
 assert.deepEqual(bytes,[206,...file(join(root,'assets',victim)).subarray(2,10)])
 await p.close()
 // Reopen the actual installed home, not a harness page outside the
 // inventory. Firefox can leave that other URL uncontrolled on purpose.
 const q=await attach()
 await q.goto(url,{waitUntil:'domcontentloaded'})
 await q.click('#start')
 await q.click('#library')
 await screen(q,'saved')
 const current=await list(q)
 assert.ok(current.length===1&&current[0].key.endsWith('update-two'))
 assert.equal(await q.evaluate(async()=>{
    const r=await navigator.serviceWorker.getRegistration()
    return r.active?.state==='activated'&&!!navigator.serviceWorker.controller
 }),true)
 const before=await q.evaluate(async name=>{
   const r=await fetch('./assets/'+name)
   return [r.status,(await r.arrayBuffer()).byteLength]
 },victim)
 assert.deepEqual(before,[200,file(join(root,'assets',victim)).length])
 assert.deepEqual(extra,[])
 console.log('Failed update preserved old version. Good update waited for old tab and loaded offline.')
 await evict(q)
 const result503=await q.evaluate(async name=>{
   const resp=await fetch('./assets/'+name)
   return [resp.status,(await resp.text()).slice(0,42)]
 },victim)
 assert.deepEqual(extra,[])
 assert.deepEqual(result503,[503,'Sundrift needs its saved files restored.'])
 await screen(q,'repair')
 await q.waitForFunction(()=>document.querySelector('#notice').textContent.includes('missing'))
 assert.deepEqual(extra,[])
 closed=false
 await q.click(button)
 await screen(q,'saved')
 await evict(q,true)
 assert.equal((await list(q))[0].n,list1[0].n)
 closed=true
 await q.goto(url+'?installed=1',{waitUntil:'domcontentloaded'})
 await q.waitForSelector('#repair')
 assert.deepEqual(extra,[])
 console.log('Same-size broken set rejected without a transport request.')
 closed=false
 interrupt=true
 await q.click('#repair')
 await q.waitForFunction(()=>document.querySelector('#status').textContent.includes('Couldn’t restore'))
 interrupt=false
 await q.click('#repair')
 await q.waitForSelector('#start',{state:'attached'})
 assert.equal((await list(q))[0].n,list1[0].n)
 const key=(await list(q))[0].key
 await q.evaluate(k=>caches.delete(k),key)
 closed=true
 await q.goto(url+'index.html',{waitUntil:'domcontentloaded'})
 await q.waitForSelector('#remove')
 await q.click('#remove')
 await q.click('#remove')
 await q.waitForFunction(()=>document.querySelector('#status').textContent.includes('copy removed'))
 assert.deepEqual(await list(q),[])
 assert.deepEqual(extra,[])
 await q.close()
 const result={engine,version:browser.version(),script:sha(file(join(root,'sundrift-sw.js'))),items:list1[0].n,
   deniedRetry:true,interrupted:true,oldTab:true,range:true,partialEviction:true,wholeEviction:true,
   assetRepair:true,repairRetry:true,removal:true,probes,requests,faults,extra}
 seal(target,result)
 console.log(result)
}finally{
 if(extra.length)console.log(extra.slice(0,6))
 await browser.close()
 await new Promise(resolve=>{http.close(resolve);http.closeAllConnections()})
}
