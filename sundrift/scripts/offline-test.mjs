/** Exercise the real service-worker lifecycle on a disposable loopback
 * origin, never an installed browser profile. --break-first also tests
 * an invalid resource and clean retry. Close the server before replay. */
import * as engines from 'playwright'
import {createServer} from 'node:http'
import {readFileSync as file,readdirSync as ls,existsSync,mkdirSync,writeFileSync as save} from 'node:fs'
import {strict as assert} from 'node:assert'
import {extname,join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
const [path='dist',out='offline-results']=process.argv.slice(2)
mkdirSync(out,{recursive:true})
const root=resolve(path),engine=process.env.TEST_ENGINE||'chromium'
const broken=process.argv.includes('--break-first')
let bad=broken
const type=engines[engine]
const js=engine==='chromium'
const launch=js?{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'],
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)}:
  {executablePath:type.executablePath(),...(engine==='firefox'?{firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.webrender.software':true}}:{})}
const b=await type.launch({headless:!process.env.HEADFUL,timeout:180000,...launch})
const suffix={'.js':'text/javascript','.html':'text/html;charset=utf-8','.css':'text/css','.webmanifest':'application/manifest+json',
  '.bin':'application/octet-stream','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.mp3':'audio/mpeg','.glb':'model/gltf-binary','.svg':'image/svg+xml','.webp':'image/webp'}
const headers=Object.fromEntries(file('_headers','utf8').split('\n').filter(l=>l.startsWith('  ')&&!l.includes('Cache-Control')).map(l=>[l.slice(2,l.indexOf(':')),l.slice(l.indexOf(':')+2)]))
const files=new Map([['/','index.html'],['/sundrift-sw.js','sundrift-sw.js'],...ls(join(root,'assets')).map(x=>['/assets/'+x,'assets/'+x])])
const denied=[],faults=[],external=[],visits=[]
let damaged=0
const server=createServer((req,res)=>{
  const name=files.get(req.url)
  if(req.method!=='GET'||!name){
    denied.push([req.method,req.url]);res.writeHead(404);res.end();return
  }
  visits.push(req.url)
  let data=file(join(root,name))
  if(bad&&name.includes('small0-b')){damaged++;data=Buffer.from('bad')}
  res.writeHead(200,{...headers,'Content-Type':suffix[extname(name)],'Cache-Control':'no-store'})
  res.end(data)
})
async function stop(){
  if(!server.listening)return
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
}
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const url='http://127.0.0.1:'+server.address().port+'/'
 const c=await b.newContext({hasTouch:true,viewport:{width:390,height:844},isMobile:engine!=='firefox'})
 c.setDefaultTimeout(330000)
 c.on('request',req=>{
  if(/^https?:/.test(req.url())&&!req.url().startsWith(url))external.push(req.url().slice(0,40))
 })
 const attach=async()=>{
  const p=await c.newPage()
  p.on('pageerror',e=>faults.push(e.message.slice(0,160)))
  p.on('console',m=>{if(!bad&&m.type()==='error')faults.push(m.text().slice(0,166))})
  return p
 }
 const snap=(p,name)=>p.screenshot({path:join(out,name+'.png'),animations:'disabled'})
 const pick=(p,key)=>p.locator(key).tap()
 const screen=async(p,state)=>p.waitForSelector('#offline-copy[data-state="'+state+'"]')
 const keys=async p=>p.evaluate(async()=>{
  const names=(await caches.keys()).filter(k=>k.startsWith('sundrift-static-v1/'))
  const assets=await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(q=>new URL(q.url).pathname)))
  return assets.flat().sort()
 })
 const a=await attach()
 await a.goto(url,{waitUntil:'domcontentloaded'})
 await pick(a,'#start')
 await pick(a,'#library')
 await screen(a,'new')
 assert.deepEqual(await keys(a),[])
 assert.equal(await a.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length),0)
 await snap(a,'offer')
 console.log('No initial install')
 await pick(a,'#offline-button')
 if(broken){
   await a.waitForFunction(()=>document.querySelector('#offline-button')?.textContent==='Retry')
   assert.ok(damaged)
   assert.deepEqual(await keys(a),[])
   bad=false
   console.log('Corrupt response rejected')
   await pick(a,'#offline-button')
 }
 await screen(a,'saved')
 await a.waitForFunction(()=>!!navigator.serviceWorker.controller)
 const inventory=await keys(a)
 assert.deepEqual(inventory,[...files.keys()].filter(k=>k!=='/sundrift-sw.js').sort())
 await snap(a,'saved')
 console.log('Saved',inventory.length)
 await a.close()
 const first=visits.length
 await stop()
 const p=await attach()
 await p.goto(url,{waitUntil:'domcontentloaded'})
 await pick(p,'#start')
 assert.equal(await p.textContent('#track-title'),'Afterglow')
 await pick(p,'#library')
 await screen(p,'saved')
 await pick(p,'[data-song="3"]')
 const ready=name=>p.waitForFunction(name=>document.getElementById('track-title').textContent===name&&!document.getElementById('ride').disabled,name)
 await ready('Void Signal')
 await p.keyboard.press('d')
 await p.waitForSelector('#song-plot')
 await p.keyboard.press('Escape')
 console.log('Fresh tab with server closed')
 const pcm=execFileSync('ffmpeg',['-v','error','-i','assets/afterglow.mp3','-t','5.1','-ar','44100','-ac','2','-f','wav','-'],{maxBuffer:2000000})
 pcm.writeUInt32LE(pcm.length-8,4)
 const i=pcm.indexOf('data',36)
 pcm.writeUInt32LE(pcm.length-i-8,i+4)
 await p.setInputFiles('#audio-file',{name:'Local example.wav',mimeType:'audio/wav',buffer:pcm})
 await ready('Local example')
 await p.keyboard.press('d')
 await p.waitForSelector('#song-plot')
 const map=await p.innerText('#dialog')
 assert.match(map,/neural|hybrid|fusion/i)
 await pick(p,'#close')
 await pick(p,'#ride')
 await p.waitForSelector('#overlay[data-type="results"], #overlay [data-action="quiet"]')
 if(await p.locator('[data-action="quiet"]').isVisible()){
   await snap(p,'offline-audio-error')
   throw Error('No audio output for the offline ride. Check the browser audio device.')
 }
 await p.waitForSelector('#overlay[data-type="results"]')
 await pick(p,'#review')
 await p.waitForSelector('#run-summary')
 await snap(p,'offline-review')
 await pick(p,'#close')
 await pick(p,'[data-action="restart"]')
 await p.waitForSelector('#overlay[data-type="results"]',{state:'hidden'})
 await p.waitForSelector('#overlay[data-type="results"]')
 await pick(p,'[data-action="home"]')
 assert.deepEqual(await keys(p),inventory)
 console.log('Completed new local audio offline')
 await pick(p,'#start')
 await pick(p,'#library')
 await screen(p,'saved')
 await pick(p,'#offline-button')
 await screen(p,'confirm')
 await pick(p,'#offline-keep')
 await screen(p,'saved')
 assert.deepEqual(await keys(p),inventory)
 await pick(p,'#offline-button')
 await pick(p,'#offline-button')
 await screen(p,'new')
 assert.deepEqual(await keys(p),[])
 assert.equal(visits.length,first)
 assert.deepEqual(denied,[])
 assert.deepEqual(external,[])
 assert.deepEqual(faults,[])
 const result={engine,browser:b.version(),cached:inventory.length,tracks:inventory.filter(s=>s.endsWith('.mp3')).length,
  damagedRejected:broken,serverClosed:true,uploadCached:false,completed:true,review:true,restart:true,removed:true,faults,denied,external}
 save(join(out,'pwa.json'),JSON.stringify(result,null,2)+'\n')
 console.log(result)
}finally{
 await stop()
 await b.close()
 if(denied.length||external.length||faults.length)console.log({denied,external,faults})
}
