/** Exercise the real packaged file under a clean profile. A refusing
 * transport proxy provides a second boundary below Playwright routing. */
import * as engines from 'playwright'
import {createServer} from 'node:http'
import {readFileSync as file,existsSync,mkdirSync,writeFileSync as save} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {sha} from './inputs.mjs'
const [path,out]=process.argv.slice(2),rest=process.argv.includes('--rest'),fault=process.argv.includes('--no-workers')
const study=process.argv.includes('--study')
const engine=process.env.TEST_ENGINE||'chromium'
if(!path||!out)throw Error('standalone document and new output directory required')
mkdirSync(out,{recursive:true})
const url=pathToFileURL(resolve(path)).href
const calls=[],faults=[],transport=[]
// No HTTP origin or web server serves the game. This socket never forwards.
const proxy=createServer((req,res)=>{transport.push({method:req.method,host:req.headers.host});res.writeHead(502);res.end()})
proxy.on('connect',(req,s)=>{transport.push({method:'CONNECT',host:req.url});s.destroy()})
await new Promise(r=>proxy.listen(0,'127.0.0.1',r))
const chromium=engine==='chromium'
const opts=chromium?{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--proxy-bypass-list=<-loopback>','--disable-background-networking'],
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)}:
  {executablePath:engines[engine].executablePath(),...(engine==='firefox'?{firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.webrender.software':true}}:{})}
function fixture(){
  const sr=48000,d=rest?48:6.43,n=Math.round(sr*d)
  const pcm=Buffer.alloc(44+2*n)
  pcm.write('RIFF');pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8)
  pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22)
  pcm.writeUInt32LE(sr,24);pcm.writeUInt32LE(sr*2,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34)
  pcm.write('data',36);pcm.writeUInt32LE(pcm.length-44,40)
  for(let i=0;i<200;i++){
    const t=.13+i*(rest?.5:.413)
    if(t>=d)break
    if(rest&&t>=18&&t<30)continue
    for(let j=0,k=Math.round(t*sr);j<2400&&k+j<n;j++){
      const u=j/sr
      pcm.writeInt16LE(Math.round(32767*(i%4?.35:.85)*Math.sin(2*Math.PI*180*u)*Math.exp(-90*u)),44+(k+j)*2)
    }
  }
  return pcm
}
let browser,page
try{
 browser=await engines[engine].launch({headless:!process.env.HEADFUL,timeout:180000,...opts,proxy:{server:'http://127.0.0.1:'+proxy.address().port}})
 const c=await browser.newContext({viewport:{width:832,height:514},reducedMotion:'reduce'})
 c.setDefaultTimeout(480000)
 c.on('request',req=>{if(/^(https?|wss?):/i.test(req.url()))calls.push([req.method(),req.resourceType()])})
 await c.route('**/*',route=>{
   const u=route.request().url()
   if(u===url||/^(blob|data):/.test(u))return route.continue()
   calls.push(['denied',new URL(u).protocol])
   return route.abort()
 })
 await c.routeWebSocket(/^wss?:/i,ws=>{calls.push(['websocket']);ws.close()})
 if(engine!=='webkit')await c.setOffline(true)
 await c.addInitScript(disable=>{
   window.cold={initial:Object.keys(localStorage).length,charts:[],workers:0,inferences:0,sourceStarts:[],assets:[]}
   window.Worker=class extends Worker{
     constructor(...args){
       if(disable)throw new DOMException('Denied by fixture','SecurityError')
       super(...args)
       window.cold.workers++
       this.addEventListener('message',({data})=>{
         const c=data.chart??data
         if(c?.beat&&c?.bar)window.cold.inferences++
         if(c?.beats)window.cold.charts.push({bar:c.bars.length,seconds:c.duration,neural:c.tracking.neural,
           path:c.tracking.path,attempts:c.plan.audit.attempts,misses:c.plan.checked.misses,errors:c.plan.checked.maxError,
           gapBars:c.bars.filter(b=>b.start>=18&&b.start<30).length,locked:c.beatWeight.slice(2000,2800).filter(v=>v>=.86).length,
           version:c.listening?.version})
       })
     }
   }
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     if(!this.loop)window.cold.sourceStarts.push([this.buffer?.duration,args[1]??0,this.playbackRate.value])
     return start.apply(this,args)
   }
 },fault)
 page=await c.newPage()
 page.on('pageerror',e=>{faults.push(e.message.slice(0,120));console.log('Error',faults.at(-1))})
 page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,120))})
 const p=page,click=css=>p.locator(css).click({timeout:90000}),shown=css=>p.waitForSelector(css,{state:'visible'})
 const shot=name=>p.screenshot({path:join(out,name+'.png'),animations:'disabled'})
 const start=Date.now()
 await p.goto(url,{waitUntil:'domcontentloaded'})
 await shown('#start')
 await p.waitForFunction(()=>document.querySelector('#overlay')?.dataset.type==='error'||document.querySelector('#start')?.getClientRects().length)
 if(await p.locator('#overlay[data-type="error"]').isVisible())throw Error(await p.locator('#dialog').innerText())
 const home=await p.evaluate(()=>window.cold)
 console.log('Home in',Date.now()-start,'ms')
 assert.equal(home.initial,0);assert.equal(home.inferences,0)
 await click('#start')
 const pcm=fixture()
 await p.setInputFiles('#audio-file',{name:'Unseen probe.wav',mimeType:'audio/wav',buffer:pcm})
 await p.waitForFunction(()=>document.querySelector('#track-title')?.textContent==='Unseen probe'&&!document.querySelector('#ride').disabled)
 console.log('Cold setup, file scheme',engine)
 let info,trial
 if(study){
   const {playStudy}=await import('./study-check.mjs')
   trial=await playStudy(p,click,shown,shot)
 }else{
 await p.keyboard.press('d')
 console.log('Requested map',await p.evaluate(()=>({waiting:!document.querySelector('#loading').hidden,focus:document.activeElement?.id})))
 await p.waitForFunction(()=>document.querySelector('#song-plot')||!document.querySelector('#notice').hidden||document.querySelector('#overlay')?.dataset.type==='error')
 if(!await p.locator('#song-plot').count())throw Error(await p.locator('#notice').innerText())
 await shown('#song-plot')
 console.log('Chart in',Date.now()-start,'ms',await p.evaluate(()=>window.cold.charts))
 info=await p.evaluate(()=>window.cold)
 if(!fault){
   assert.equal(info.charts.length,1);assert.equal(info.charts[0].neural,true)
   assert.ok(info.inferences>0&&info.charts[0].misses===0&&info.charts[0].errors<=.07)
   if(rest&&process.argv.includes('--recovered')){
     assert.equal(info.charts[0].bar,18);assert.equal(info.charts[0].locked,0);assert.equal(info.charts[0].gapBars,0)
   }
 }
 await click('#map-more')
 const tab=p.locator('[data-view="evidence"]')
 if(await tab.count())await tab.click()
 await shot('inspector')
 await click('#close')
 console.log('Standalone inspector',info.charts)
 await click('#ride')
 await shown('#overlay[data-type="results"]')
 await click('#review')
 await shown('#run-summary')
 await shot('review')
 await click('#close')
 await click('[data-action="restart"]')
 await p.waitForFunction(()=>window.cold.sourceStarts.filter(a=>a[0]>5).length>=2)
 await shown('#overlay[data-type="results"]')
 await click('[data-action="home"]')
 await shown('#start')
 }
 info=await p.evaluate(()=>window.cold)
 assert.equal(info.charts.length,study?2:fault?0:1)
 assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes('Unseen probe')),false)
 assert.ok(info.sourceStarts.filter(a=>a[0]>5).every(a=>a[2]===1&&a[1]===0))
 assert.deepEqual(calls,[]);assert.deepEqual(faults,[])
 const result={engine,browser:browser.version(),file:sha(file(path)),fixture:sha(pcm),wallMs:Date.now()-start,rest,fault,home,info,
    fileScheme:true,fresh:true,completed:true,trial,review:!study,restart:!study,browserOffline:engine!=='webkit',calls,faults,
    refusedTransport:transport.map(r=>({...r,host:r.host?.replace(/:.*/,'')}))}
 save(join(out,'portable.json'),JSON.stringify(result,null,2)+'\n')
 console.log('Portable check passed',result.browser,transport.length)
}catch(e){
 console.log({calls,faults,transport,state:await page?.evaluate(()=>({focus:document.activeElement?.id,info:window.cold,loading:document.querySelector('#loading')?.textContent?.trim().slice(0,90),notice:document.querySelector('#notice')?.textContent})).catch(()=>undefined)})
 await page?.screenshot({path:join(out,'problem.png'),timeout:60000}).catch(()=>{})
 throw e
}finally{
 await browser?.close()
 proxy.closeAllConnections()
 proxy.close()
}
