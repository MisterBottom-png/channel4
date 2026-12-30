/** Exercise the real preview's built-in worker from a clean mobile profile. */
import {chromium} from 'playwright'
import {join,basename,extname} from 'node:path'
import {readFileSync as file,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const [root,screenshot]=process.argv.slice(2)
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.bin':'application/octet-stream',
 '.svg':'image/svg+xml','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.wasm':'application/wasm',
 '.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'}
const site='https://sundrift-preview.invalid'
const rules=file(join(root,'_headers'),'utf8').split('\n').find(x=>x.includes('Content-Security-Policy:')).trim().slice('Content-Security-Policy: '.length)
assert(rules.includes("worker-src 'self' blob: data:;")&&rules.includes("media-src 'self' blob: data:;"))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
 const issues=[]
 page.on('pageerror',e=>{issues.push(e.message.slice(0,200));console.log('page error',e.message.slice(0,200))})
 page.on('console',m=>{
   if(m.type()!=='error')return
   if(m.text().includes('Content Security Policy'))issues.push('CSP')
   console.log('browser',m.text().slice(0,230))
 })
 page.on('worker',()=>console.log('created worker'))
 await page.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(['blob:','data:'].includes(url.protocol))return r.continue()
    if(url.origin!==site){issues.push('external');return r.abort()}
    const path=url.pathname==='/'?'index.html':'assets/'+basename(url.pathname)
    const b=file(join(root,path))
    await r.fulfill({contentType:types[extname(path)],body:b,headers:{'Content-Security-Policy':rules}})
 })
 await page.addInitScript(()=>{
    window.charts=[]
    window.Worker=class extends Worker{
      constructor(...params){
        super(...params)
        this.addEventListener('message',e=>{
          const c=e.data.chart??e.data
          if(!c?.beats)return
          const a=c.listening.layers
          window.charts.push({bpm:c.bpm,passes:c.plan.reference.passes.length,neural:c.tracking.neural,
            path:c.tracking.path,attempts:c.plan.audit.attempts,detail:a.detail,count:a.transients.length,
            totals:['impact','strike','tick'].map(k=>a.transients.filter(t=>t.kind===k).length)})
        })
      }
    }
 })
 page.setDefaultTimeout(290000)
 await page.goto(site,{waitUntil:'domcontentloaded'})
 assert.match(await page.title(),/Drum preview/)
 console.log('open')
 await page.locator('#start').tap()
 await page.waitForFunction(()=>!document.getElementById('ride').disabled)
 assert.equal(await page.textContent('#setup-heading'),'Drum preview')
 const before=await page.locator('#ride').boundingBox()
 assert(before&&before.y+before.height<=844)
 console.log('ready')
 await page.locator('#ride').tap()
 console.log('tap')
 const progress=setInterval(async()=>{
   try{console.log('progress',await page.evaluate(()=>[window.charts.length,document.getElementById('hud').hidden,document.getElementById('loading-progress').value,document.getElementById('loading-label').textContent,document.getElementById('modal-heading').textContent,document.title]))}catch{}
 },15000)
 progress.unref()
 await page.waitForFunction(()=>window.charts.length>0&&document.querySelector('#overlay[hidden]')&&!document.querySelector('#hud').hidden)
 clearInterval(progress)
 const chart=await page.evaluate(()=>window.charts[0])
 console.log('playing',JSON.stringify(chart))
 assert(chart.passes>0&&chart.detail==='shared'&&chart.count>0&&chart.totals.every(n=>n>0))
 await page.locator('#dive').tap()
 if(screenshot)await page.screenshot({path:screenshot})
 await page.locator('#pause').tap()
 await page.waitForFunction(()=>!document.querySelector('#overlay').hidden)
 assert.deepEqual(issues,[])
 console.log('touch passed')
}finally{await browser.close()}
