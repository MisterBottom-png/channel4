/** Exercise the packaged, offline clock UI on an isolated local route.
 * The only sound is the explicitly started test signal. */
import { chromium,firefox,webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFileSync as file,mkdirSync,writeFileSync as save,existsSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../../benchmark-bundle.mjs'
const [engine,dir,entry='dist/play.html']=process.argv.slice(2)
mkdirSync(dir,{recursive:true})
const type={chromium,firefox,webkit}[engine]
assert.ok(type)
const executablePath=engine==='chromium'?(process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)):type.executablePath()
const args=engine==='chromium'?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']:[]
const prefs=engine==='firefox'?{firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.webrender.software':true}}:{}
const b=await type.launch({headless:!process.env.HEADFUL,executablePath,args,timeout:180000,...prefs})
const origin='http://127.0.0.1:8438/'
const requests=[],errors=[]
const html=file(entry)
try{
  const c=await b.newContext({hasTouch:true,viewport:{width:720,height:740}})
  const p=await c.newPage()
  p.setDefaultTimeout(175000)
  p.on('pageerror',m=>errors.push(m.message.slice(0,150)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
  await c.route('**/*',r=>{
    const url=r.request().url()
    if(url.startsWith('blob:'+origin))return r.continue()
    requests.push(url.slice(0,95))
    return url===origin?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort()
  })
  await p.goto(origin,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#start:enabled')
  if(engine!=='webkit')await c.setOffline(true)
  console.log('ready',engine)
  const click=selector=>p.locator(selector).click()
  const screen=async tag=>p.screenshot({path:join(dir,tag+'.png'),animations:'disabled'})
  const saved=()=>p.evaluate(()=>localStorage.getItem('sundrift.1.syncMs'))
  const range=()=>p.locator('#sync-range').inputValue()
  const open=async()=>{await p.waitForSelector('#overlay[data-type=settings]');await click('#sync-open');await p.waitForSelector('#sync-range')}
  await p.keyboard.press('m')
  await p.keyboard.press('h')
  await p.waitForSelector('#got-it')
  await screen('help')
  await click('#got-it')
  await p.locator('#sync-open').tap()
  assert.equal(await range(),'0')
  await click('#sync-test')
  await p.waitForFunction(()=>+document.getElementById('sync-view').dataset.tick>=1)
  await Promise.all([screen('testing'),p.evaluate(()=>document.fonts.ready)])
  await click('#sync-more')
  assert.equal(await range(),'5')
  await p.locator('#sync-range').press('ArrowRight')
  assert.equal(await range(),'10')
  await click('#sync-less')
  // Screenshots and accessibility checks can outlast the 24-tick test
  // on a software renderer. Exercise an actual running → stopped edge,
  // even when the previous run already stopped on its own.
  if(!await p.locator('#sync-view.running').count()){
    assert.equal((await p.locator('#sync-test').textContent()).trim(),'Play ticks')
    await click('#sync-test')
    await p.waitForSelector('#sync-view.running')
  }
  const stopped=await p.locator('#sync-test').evaluate(button=>{
    const view=document.getElementById('sync-view')
    if(!view.classList.contains('running')||button.textContent.trim()!=='Stop ticks')return false
    button.click()
    return !view.classList.contains('running')&&!view.hasAttribute('data-tick')
  })
  assert.equal(stopped,true)
  assert.equal((await p.locator('#sync-test').textContent()).trim(),'Play ticks')
  assert.equal(await saved(),null)
  const setValue=v=>p.locator('#sync-range').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},v)
  await setValue(90)
  const widths=engine==='chromium'?[[320,568],[390,844],[568,320],[620,416],[844,390],[980,700]]:[[320,568],[844,390],[740,650]]
  const checks=[]
  for(const [width,height]of widths){
    await p.setViewportSize({width,height})
    const info=await p.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const d=document.getElementById('dialog'),f=document.getElementById('sync-view')
      return {page:document.documentElement.scrollWidth-innerWidth,dialog:d.scrollWidth-d.clientWidth,
        controls:[...d.querySelectorAll('button')].map(e=>{
          // The primary button intentionally clips two decorative skewed stripes.
          // Compare the rendered text and SVG against the visible border instead.
          const btn=e.getBoundingClientRect(),labels=document.createRange()
          labels.selectNodeContents(e)
          const b=labels.getBoundingClientRect()
          return Math.max(0,btn.left-b.left,b.right-btn.right,btn.top-b.top,b.bottom-btn.bottom)
        }),sun:f.clientWidth,
        vertical:d.scrollHeight-d.clientHeight}
    })
    console.log(width,height,info.page,info.dialog,info.controls,info.vertical)
    assert.ok(info.page<1&&info.dialog<2&&Math.max(...info.controls)<3&&info.sun>155)
    checks.push({width,height,scrollHeight:info.vertical})
    await screen(String(width))
  }
  await click('#sync-save')
  assert.equal(await saved(),'90')
  assert.equal(await p.getAttribute('#mute','aria-label'),'Unmute')
  await open()
  assert.equal(await range(),'90')
  await setValue(-125)
  await click('#sync-test')
  await p.waitForFunction(()=>document.getElementById('sync-view').dataset.tick!==undefined)
  await p.keyboard.press('Escape')
  assert.equal(await saved(),'90')
  await open()
  assert.equal(await range(),'90')
  await click('#sync-zero')
  assert.equal(await range(),'0')
  await click('#sync-save')
  assert.equal(await saved(),'0')
  await p.waitForSelector('#overlay[data-type=settings]')
  await p.locator('#reduced').setChecked(true)
  await click('#sync-open')
  assert.equal(await p.locator('.sync-orbit i').first().isVisible(),false)
  await click('#close')
  assert.deepEqual(requests,[origin])
  assert.deepEqual(errors,[])
  const result={engine,version:b.version(),standalone:digest(html),checks,requests:requests.length,
    tick:true,save:true,discard:true,mute:true,reset:true,keyboard:true,reduced:true,errors}
  save(join(dir,'panel.json'),JSON.stringify(result,null,2)+'\n')
  console.log('passed',engine)
}finally{await b.close()}
