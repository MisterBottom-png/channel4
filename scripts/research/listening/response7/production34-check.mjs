/** Verify the downloaded report against what the real preview worker
 * delivered. This test never submits the JSON or records any local song. */
import {chromium} from 'playwright'
import {join,basename,extname} from 'node:path'
import {readFileSync as file,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const [root,output]=process.argv.slice(2)
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.bin':'application/octet-stream',
 '.svg':'image/svg+xml','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.wasm':'application/wasm',
 '.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'}
const site='https://sundrift-export.invalid'
const rules=file(join(root,'_headers'),'utf8').split('\n').find(x=>x.includes('Content-Security-Policy:')).trim().slice('Content-Security-Policy: '.length)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
 const issues=[]
 page.on('pageerror',e=>{issues.push(e.message.slice(0,200));console.log('page error',e.message.slice(0,200))})
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
 await page.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(['blob:','data:'].includes(url.protocol))return r.continue()
    if(url.origin!==site){issues.push('external');return r.abort()}
    const path=url.pathname==='/'?'index.html':'assets/'+basename(url.pathname)
    const b=file(join(root,path))
    await r.fulfill({contentType:types[extname(path)],body:b,headers:{'Content-Security-Policy':rules}})
 })
 await page.addInitScript(()=>{
    window.Worker=class extends Worker{
      constructor(...params){
        super(...params)
        this.addEventListener('message',e=>{
          const c=e.data.chart??e.data
          if(!c?.beats)return
          const a=c.listening.layers
          window.captured={bpm:c.bpm,profile:a.parts.profile,parts:a.parts.entries,hits:a.transients}
        })
      }
    }
 })
 page.setDefaultTimeout(280000)
 await page.goto(site,{waitUntil:'domcontentloaded'})
 assert.match(await page.title(),/Ride the rhythm/)
 await page.locator('#start').tap()
 await page.waitForFunction(()=>!document.getElementById('ride').disabled)
 console.log('setup')
 await page.keyboard.press('d')
 await page.locator('#song-plot').waitFor({state:'visible'})
 await page.locator('[data-lens="Parts"]').tap()
 console.log('parts')
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#map-save').tap()])
 const raw=file(await download.path(),'utf8')
 const {title,analysis,version}=JSON.parse(raw)
 assert.equal(version,5)
 assert.equal(title,'Afterglow')
 const report=analysis.instruments
 const {profile,parts,hits,bpm}=await page.evaluate(()=>window.captured)
 assert.equal(bpm,128)
 assert.equal(profile,'temporal')
 assert.equal(hits.length,477)
 assert.equal(report.version,1)
 assert.equal(report.profile,profile)
 assert.equal(report.events.length,hits.length+parts.length)
 const byId=new Map()
 const counts={}
 let t=-1
 for(const e of report.events){
    assert(e.peak>=t&&e.peak>=e.start&&e.end>=e.peak&&e.end<=analysis.duration)
    t=e.peak
    for(const n of [e.confidence,e.onset,e.sustain,e.prominence])assert(n>=0&&n<=1)
    const drum=e.source==='transients'
    const z=(drum?hits:parts)[e.origin]
    assert.equal(e.peak,z.peak)
    assert.equal(e.instrument,drum?{impact:'kick',strike:'snare',tick:'cymbals'}[z.kind]:z.instrument)
    assert.equal(e.confidence,drum?z.evidence:z.support)
    assert.equal(e.status,drum||z.confirmed&&z.instrument!=='vocals'?'detected':'tentative')
    byId.set(e.source+':'+e.origin,e)
    const group=counts[e.instrument]??={detected:0,tentative:0,available:true}
    group[e.status]++
 }
 assert.equal(byId.size,report.events.length)
 for(const [k,v] of Object.entries(counts))assert.deepEqual(report.summary[k],v)
 assert.equal(report.summary.vocals.detected,0)
 for(const e of analysis.listening.events)if(['transients','parts'].includes(e.source)){
    assert.equal(byId.get(e.source+':'+e.origin).peak,e.peak)
 }
 assert.doesNotMatch(raw,/"(?:filename|audio|affinity|experimental|fingerprint|seed|spectrum|scoreKey)"/)
 assert.deepEqual(issues,[])
 console.log('export',title,raw.length,report.events.length,JSON.stringify(report.summary))
 if(output)await download.saveAs(output)
 await page.keyboard.press('Escape')
 await page.locator('#ride').tap()
 await page.locator('#hud').waitFor({state:'visible'})
 await page.locator('#dive').tap()
 await page.locator('#pause').tap()
 assert.deepEqual(issues,[])
 console.log('playback passed')
}finally{await browser.close()}
