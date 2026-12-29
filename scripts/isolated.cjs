/** Test the deployed game build. Fulfill only local, known files. Do not start
 * a network listener or permit browser requests to reach the Internet. */
const {chromium,firefox}=require('playwright')
const {readFileSync:file,existsSync}=require('node:fs')
const {extname}=require('node:path')
const assert=require('node:assert/strict')
async function fixture(fn,opts){
  const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  const args=process.env.SOFTWARE==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']:[]
  const browser=process.env.TEST_ENGINE==='firefox'?
    await firefox.launch({headless:!process.env.HEADFUL,firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.webrender.software':true}}):
    await chromium.launch({executablePath,args})
  const origin='http://127.0.0.1:8438'
  const types={'.png':'image/png','.webmanifest':'application/manifest+json','.html':'text/html;charset=UTF-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.bin':'application/octet-stream','.wasm':'application/wasm'}
  const headers=Object.fromEntries(file('_headers','utf8').split('\n').filter(l=>l.startsWith('  ')&&!l.includes('Cache-Control')).map(l=>[l.slice(2,l.indexOf(':')),l.slice(l.indexOf(':')+2)]))
  try{
    const p=await browser.newPage({viewport:opts.viewport,hasTouch:opts.touch,isMobile:opts.touch&&process.env.TEST_ENGINE!=='firefox'})
    p.setDefaultTimeout(220000)
    const faults=[],paths=[]
    await p.context().route('**/*',async r=>{
      const url=new URL(r.request().url()),path=url.pathname
      if(url.origin!==origin||!/^\/(?:assets\/[a-zA-Z0-9._-]+)?$/.test(path)||r.request().method()!=='GET'||opts.personal&&path!=='/'){
        faults.push('Unexpected request')
        return r.abort()
      }
      const target=path==='/'?opts.personal||'dist/index.html':'dist'+path
      paths.push(path)
      await r.fulfill({status:200,body:file(target),contentType:types[extname(target)],headers:opts.personal?{}:headers})
    })
    p.on('pageerror',err=>faults.push(err.message.slice(0,250)))
    p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,180))})
    await opts.before(p)
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'})
    await p.locator('#start').click()
    await p.waitForSelector('#ride:enabled')
    if(opts.personal)await p.context().setOffline(true)
    console.log('Ready',await p.locator('#track-details').innerText())
    await fn(p)
    if(opts.personal)assert.deepEqual(paths,['/'])
    assert.deepEqual(faults,[])
  }finally{await browser.close()}
}
// A deterministic capture needs the finished chart before starting its
// controlled clock. D prepares that same course without starting audio.
async function prepareCourse(p) {
  await p.waitForSelector('#ride:enabled')
  await p.keyboard.press('d')
  await p.waitForSelector('#song-plot')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#overlay[hidden]',{state:'attached'})
}
module.exports={fixture,assert,prepareCourse}
