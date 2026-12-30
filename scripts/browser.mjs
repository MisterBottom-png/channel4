/** Exercise a production build on an isolated loopback origin. No network
 * request is permitted to leave Playwright's local route handler. */
import { chromium,firefox,webkit } from 'playwright'
import { existsSync,readFileSync as file,mkdirSync,writeFileSync } from 'node:fs'
import { join,extname } from 'node:path'
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
const index=process.argv.indexOf('--out'),out=index>0?process.argv[index+1]:null
if(out)mkdirSync(out,{recursive:true})
const engine=process.env.TEST_ENGINE||'chromium'
const type={chromium,firefox,webkit}[engine]
assert.ok(type,'TEST_ENGINE must be chromium, firefox, or webkit')
const executablePath=engine==='chromium'?(process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)):type.executablePath()
const args=engine==='chromium'?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']:[]
const prefs=engine==='firefox'?{firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.webrender.software':true}}:{}
const b=await type.launch({headless:!process.env.HEADFUL,executablePath,args,timeout:180000,...prefs})
const origin='http://127.0.0.1:8438'
const headers=Object.fromEntries(file('_headers','utf8').split('\n').filter(l=>l.startsWith('  ')&&!l.includes('Cache-Control')).map(l=>[l.slice(2,l.indexOf(':')),l.slice(l.indexOf(':')+2)]))
const types={'.png':'image/png','.webmanifest':'application/manifest+json','.html':'text/html;charset=UTF-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.bin':'application/octet-stream','.wasm':'application/wasm'}
const samples=execFileSync('ffmpeg',['-v','error','-i','assets/afterglow.mp3','-t','5.1','-ar','44100','-ac','2','-f','wav','-'],{maxBuffer:2000000})
// The WAV is written through a pipe, so close its RIFF chunks here.
// Some stricter decoders reject an unknown chunk size even for PCM.
samples.writeUInt32LE(samples.length-8,4)
const offset=samples.indexOf('data',36)
assert.ok(offset>0)
samples.writeUInt32LE(samples.length-offset-8,offset+4)
const report=[]
async function check(kind){
  const single=kind==='offline',touch=kind==='touch',unavailable=kind==='unavailable'
  const context=await b.newContext({hasTouch:touch,isMobile:touch&&engine!=='firefox',viewport:touch?{width:390,height:844}:{width:864,height:540}})
  const syncMs=process.argv.includes('--sync')?({desktop:-200,offline:90,touch:400,unavailable:0})[kind]:0
  if(syncMs)await context.addInitScript(v=>localStorage.setItem('sundrift.1.syncMs',String(v)),syncMs)
  const p=await context.newPage()
  const activity=[],faults=[],rejected=[]
  p.setDefaultTimeout(245000)
  await context.route('**/*',async r=>{
    const url=new URL(r.request().url()),path=url.pathname
    // WPE WebKit intercepts the same-origin Blob URLs used for inline
    // worker code. Other engines handle these in memory before routing.
    if(url.origin===origin&&url.protocol==='blob:'&&r.request().method()==='GET')return r.continue()
    if(url.origin!==origin||!/^\/(?:assets\/[a-zA-Z0-9._-]+)?$/.test(path)||r.request().method()!=='GET'){
      rejected.push(url.origin+path.slice(0,40));await r.abort();return
    }
    const target=path==='/'?single?'play.html':'index.html':path.slice(1)
    activity.push(path)
    await r.fulfill({status:200,body:file('dist/'+target),contentType:types[extname(target)],headers:single?{}:headers})
  })
  p.on('pageerror',err=>{faults.push(err.message.slice(0,300))})
  p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,300))})
  p.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==origin)rejected.push(req.url().slice(0,64))})
  await p.addInitScript(()=>{
    window.charts=[]
    window.sourceStops=0
    const stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.stop=function(...args){
      if(!this.loop)window.sourceStops++
      return stop.apply(this,args)
    }
    window.Worker=class extends Worker{
      constructor(...params){
        super(...params)
        this.addEventListener('message',e=>{
          const c=e.data.chart??e.data
          if(c?.beats)window.charts.push({bpm:c.bpm,passes:c.plan.reference.passes.length,neural:c.tracking.neural,
            path:c.tracking.path,bar:c.bars.length,seconds:c.duration,attempts:c.plan.audit.attempts})
        })
      }
    }
  })
  const pick=async css=>p.locator(css)[touch?'tap':'click']()
  const shown=async css=>p.waitForSelector(css,{state:'visible'})
  const snap=async name=>{if(out)await p.screenshot({path:join(out,kind+'-'+name+'.png'),animations:'disabled'})}
  const named=async title=>p.waitForFunction(title=>document.getElementById('track-title').textContent===title&&!document.getElementById('ride').disabled,title)
  const chart=()=>p.evaluate(()=>window.charts.at(-1))
  const send=async(sound,name='Local take')=>p.setInputFiles('#audio-file',{name:name+'.wav',mimeType:'audio/wav',buffer:sound})
  const done=async()=>p.waitForSelector('#overlay[hidden]',{state:'attached'})
  try{
    console.log(kind,'loading')
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'})
    await named('Afterglow')
    if(single){
      // WebKit's offline emulation also denies local Blob and File reads.
      // The one-request local allowlist remains active in every engine.
      if(engine!=='webkit')await context.setOffline(true)
    }
    const home=await chart()
    assert.equal(home,undefined,'Browsing the menu must not start analysis')
    const firstWorld=await p.textContent('#destination strong')
    assert.equal(firstWorld,JSON.parse(file('assets/worlds.json'))[0].name)
    await snap('home')
    const visibleControls=async selectors=>assert.deepEqual(await p.evaluate(css=>css.filter(s=>{
      const el=document.querySelector(s)
      if(!el)return true
      const {x,y,width,height}=el.getBoundingClientRect()
      const target=document.elementFromPoint(x+width/2,y+height/2)
      return !el.contains(target)||x<-.5||y<-.5||x+width>innerWidth+.5||y+height>innerHeight+.5
    }),selectors),[])
    const focused=()=>p.evaluate(()=>document.activeElement?.id)
    const setup=async()=>{
      await shown('#setup')
      await visibleControls(['#ride','#library','#listen','#prev','#next','#back','#try-trick',
        ...[0,1,2].map(n=>'.rider[data-index="'+n+'"]')])
      assert.equal(await p.locator('#song-map,#quick').count(),0)
      assert.equal(await p.getByRole('button',{name:/Music library/i}).isVisible(),true)
      assert.equal(await p.locator('#library').getAttribute('aria-keyshortcuts'),'L')
      assert.equal(await p.locator('#track-details').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true,'Keep the duration visible')
    }
    const waiting=async()=>p.waitForFunction(()=>document.querySelector('#overlay[hidden]')&&
      document.querySelector('#loading[hidden]')&&!document.querySelector('#ride').disabled)
    await visibleControls(['#start','#settings','#mute'])
    assert.deepEqual(await p.locator('#main-menu button').allTextContents().then(t=>t.map(x=>x.trim())),['Start ride','Settings'])
    const inputs=async value=>assert.equal(await p.getAttribute('#dive','aria-pressed'),String(value))
    if(kind==='desktop'||touch){
      console.log(kind,'testing settings and preview')
      if(touch)await pick('#settings')
      else {
        await p.keyboard.press('h')
        await shown('#got-it')
        assert.equal(await p.locator('#reduced,#sync-open').count(),0)
        await p.keyboard.press('Escape')
      }
      await shown('#music-volume')
      await visibleControls(['#music-volume','#effects-volume','#settings-done','#sync-open','#help'])
      await pick('#help')
      await pick('#got-it')
      assert.equal(await focused(),'help')
      await pick('#sync-open')
      await pick('#close')
      assert.equal(await focused(),'sync-open')
      await p.evaluate(()=>{
        for(const [id,n] of [['music',68],['effects',47]]){
          const el=document.getElementById(id+'-volume')
          el.value=String(n)
          el.dispatchEvent(new Event('input',{bubbles:true}))
        }
      })
      assert.deepEqual(await p.evaluate(()=>['music','effects'].map(k=>localStorage.getItem('sundrift.1.volume.'+k))),['68','47'])
      await pick('#reduced')
      await snap('settings')
      await pick('#settings-done')
      await done()
      await pick('#settings')
      assert.equal(await p.inputValue('#effects-volume'),'47')
      assert.equal(await p.inputValue('#music-volume'),'68')
      await pick('#reduced')
      await pick('#close')
      await done()
      await pick('#start')
      await setup()
      assert.equal(await focused(),'ride')
      await pick('.rider[data-index="1"]')
      if(touch)await pick('.rider[data-index="2"]')
      else await p.keyboard.press('ArrowRight')
      assert.equal(await p.getAttribute('#game','data-rider'),'2')
      assert.equal(await p.textContent('#track-title'),'Afterglow')
      await pick('#try-trick')
      await snap('setup')
      if(touch)await pick('#back')
      else await p.keyboard.press('Escape')
      await shown('#main-menu')
      assert.equal(await p.getAttribute('#game','data-rider'),'2')
      await pick('#start')
      await pick('#listen')
      await shown('#listen[aria-label="Stop preview"]')
      assert.equal(await p.textContent('#destination strong'),firstWorld)
      assert.equal(await chart(),undefined)
      await snap('preview')
      await pick('#listen')
      await shown('#listen[aria-label^="Preview song"]')
      console.log(kind,'preview stopped')
    }
    if(kind==='desktop'){
      await p.keyboard.press('m')
      assert.equal(await p.getAttribute('#mute','aria-label'),'Unmute')
      await p.keyboard.press('m')
      await p.keyboard.press('b')
      await p.keyboard.press('l')
      await shown('#browse')
      await p.keyboard.press('Escape')
      await setup()
      await pick('#library')
      assert.equal(await p.locator('[data-song]').count(),6)
      await shown('.track-option[aria-pressed=true] .record svg')
      assert.equal(await p.locator('.track-option .album-time:visible').count(),6)
      assert.equal(await p.locator('[data-song="3"] .scene-name').isVisible(),false,'Compact library must keep scenery labels off the title')
      await snap('library')
      assert.equal(await p.locator('.track-option img.cover').count(),6)
      await pick('[data-song="2"]')
      await named('Iron Tide')
      await p.locator('#next').focus()
      await p.keyboard.press('ArrowLeft')
      await named('Paper Skies')
      assert.equal(await p.getAttribute('#game','data-rider'),'2')
      // All of these choices precede the same user gesture. Only the last
      // song should be requested and receive a course.
      await p.evaluate(()=>{for(const id of ['next','next','prev'])document.getElementById(id).click()})
      await named('Iron Tide')
      assert.equal(await p.evaluate(()=>window.charts.length),0)
      await p.keyboard.press('d')
      await shown('#song-plot')
      assert.equal((await chart()).bpm,168)
      assert.equal((await chart()).neural,true)
      await pick('[data-zoom="20"]')
      await pick('#map-next')
      for(const lens of ['Lines','Parts','Form','Choices','Overview']){
        const selector='[data-lens="'+lens+'"]'
        await pick(selector)
        assert.equal(await p.getAttribute(selector,'aria-pressed'),'true')
        if(lens==='Parts'){
          await p.selectOption('#map-part','vocals')
          await p.waitForFunction(()=>document.querySelector('#map-hint').textContent.includes('experimental'))
          await p.selectOption('#map-part','snare')
          await snap('parts')
        }
        if(lens==='Form')await snap('form')
      }
      await pick('#map-more')
      for(const key of ['context','parts','moves','splits']){
        await pick('[data-view="'+key+'"]')
        assert.ok(await p.locator('#map-table tbody tr').count()>0)
      }
      await pick('[data-view="moves"]')
      const target=await p.locator('#map-table button[data-jump]').first().getAttribute('data-jump')
      await p.locator('#map-table button[data-jump]').first().click()
      assert.ok(Math.abs(+await p.inputValue('#map-range')-Number(target))<.002)
      if(await p.locator('.map-spots button').count())await p.locator('.map-spots button').first().click()
      await pick('[data-view="world"]')
      assert.ok(await p.locator('#map-table tbody tr').count()>1)
      await snap('world')
      await pick('[data-view="board"]')
      await p.locator('[data-jump]').first().scrollIntoViewIfNeeded()
      await snap('inspector')
      const [download]=await Promise.all([p.waitForEvent('download'),pick('#map-save')])
      const data=JSON.parse(file(await download.path()))
      assert.equal(data.title,'Iron Tide')
      assert.equal(data.version,5)
      checkInstruments(data.analysis)
      assert.ok(data.analysis.listening.events.length>0)
      assert.ok(data.analysis.plan.decisions.length>0)
      assert.ok(data.analysis.plan.reference.releases.length>0)
      assert.equal(data.world.coast,'caldera')
      assert.equal(data.world.passages.length,data.analysis.sections.length)
      assert.equal(data.world.route.sections.length,data.world.passages.length)
      assert.ok(data.world.route.sites.some(x=>x.crossing>1984&&x.crossing<data.world.route.length))
      assert.equal(data.analysis.plan.reference.passes.length,(await chart()).passes)
      await p.keyboard.press('Escape')
      await done()
      await setup()
      await pick('#listen')
      await shown('#game.preview')
      await snap('course-preview')
      const previousStops=await p.evaluate(()=>window.sourceStops)
      await pick('#ride')
      await shown('#hud')
      assert.equal(await p.textContent('#now-playing'),'Iron Tide')
      assert.equal(await p.locator('#game.preview').count(),0)
      assert.ok(await p.evaluate(()=>window.sourceStops)>previousStops)
      assert.equal(await p.evaluate(()=>window.charts.length),1)
      await p.keyboard.down('Space')
      await inputs(true)
      await p.keyboard.press('Shift')
      await p.keyboard.down('s')
      await p.keyboard.up('Space')
      await inputs(true)
      await p.mouse.move(260,305)
      await p.mouse.down()
      await p.keyboard.up('s')
      await inputs(true)
      await p.mouse.up()
      await inputs(false)
      await p.evaluate(()=>{
        const e=(name,id)=>document.getElementById('game').dispatchEvent(new PointerEvent(name,{bubbles:true,pointerType:'touch',pointerId:id,button:0}))
        e('pointerdown',701)
        e('pointerdown',702)
        e('pointercancel',701)
      })
      await inputs(true)
      await p.evaluate(()=>document.getElementById('game').dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true,pointerType:'touch',pointerId:702})))
      await inputs(false)
      await p.keyboard.down('ArrowDown')
      await inputs(true)
      console.log(kind,'combined input passed')
      await p.keyboard.press('p')
      await shown('[data-action="resume"]')
      await inputs(false)
      await p.keyboard.up('ArrowDown')
      await pick('[data-action="resume"]')
      await done()
      await p.keyboard.press('Escape')
      await pick('[data-action="home"]')
      await done()
      console.log(kind,'keyboard/mouse/pause')
      // Observe from *before* decode. Slow software renderers can outlive
      // the entire 4.4 s notification while awaiting the setup assertions.
      await p.evaluate(()=>{
        window.badFileNotice=new Promise(resolve=>{
          const el=document.getElementById('notice')
          const observer=new MutationObserver(()=>{
            if(!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible'){
              observer.disconnect()
              resolve(el.innerText)
            }
          })
          observer.observe(el,{childList:true,attributes:true,subtree:true})
          setTimeout(()=>{observer.disconnect();resolve('')},60000)
        })
      })
      await send(Buffer.from('invalid audio'),'Broken')
      await named('Iron Tide')
      await setup()
      assert.match(await p.evaluate(()=>window.badFileNotice),/couldn.t play.*MP3 or WAV/i)
      // Cancelling a local analysis must leave its choice intact. Choosing
      // another file after Back must prevent stale worker replies.
      await p.setInputFiles('#audio-file','tests/recordings/foundry.mp3')
      await named('foundry')
      await pick('#ride')
      await shown('#loading')
      await p.keyboard.press('Escape')
      await setup()
      await named('foundry')
    }
    if(touch){
      await p.setViewportSize({width:844,height:390})
      await setup()
      await snap('landscape')
      await pick('#ride')
      await shown('#hud')
      assert.equal((await chart()).bpm,128)
      assert.equal(await p.textContent('#now-playing'),'Afterglow')
      // Locator actionability checks wait for several WebGL frames. On a
      // software-rendered test machine those can outlast an entire song.
      // Locate the stable HUD buttons together and send real touch events.
      const pads=await p.evaluate(()=>{
        // Capture the state at each release, after the game's own handler.
        // Round trips between taps can cost several rendered frames.
        window.padEvents=[]
        const record=event=>{
          if(event.pointerType!=='touch')return
          window.padEvents.push(document.getElementById('dive').getAttribute('aria-pressed'))
          if(window.padEvents.length===3)removeEventListener('pointerup',record)
        }
        addEventListener('pointerup',record)
        return ['#dive','#boost','#pause'].map(s=>{
          const {x,y,width,height}=document.querySelector(s).getBoundingClientRect()
          return [x+width/2,y+height/2]
        })
      })
      for(const [x,y] of pads)await p.touchscreen.tap(x,y)
      await shown('[data-action="resume"]')
      assert.deepEqual(await p.evaluate(()=>window.padEvents),['false','false','false'])
      await pick('[data-action="home"]')
      await done()
      // Simulate an older browser with no WASM, without changing Web Audio.
      await p.evaluate(()=>Object.defineProperty(window,'WebAssembly',{value:undefined}))
      console.log(kind,'pads')
    }
    if(single||kind==='desktop'){
      const f=await p.evaluateHandle(([body])=>{
        const dt=new DataTransfer()
        const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0))
        dt.items.add(new File([bytes],'Local take.wav',{type:'audio/wav'}))
        return dt
      },[samples.toString('base64')])
      await p.dispatchEvent('body','dragover',{dataTransfer:f})
      await shown('#drag')
      await p.dispatchEvent('body','drop',{dataTransfer:f})
      await f.dispose()
    }else await send(samples)
    await named('Local take')
    await setup()
    const prior=await p.evaluate(()=>window.charts.length)
    if(unavailable)await p.evaluate(()=>{
      window.realAudioContext=AudioContext
      window.AudioContext=class extends window.realAudioContext{
        get state(){return 'suspended'}
        resume(){return new Promise(()=>{})}
      }
    })
    await pick('#ride')
    await p.waitForFunction(n=>window.charts.length>n,prior)
    const local=await chart()
    assert.equal(local.neural,!touch)
    assert.ok(Math.abs(local.seconds-5.1)<.01)
    console.log(kind,'local',local)
    if(unavailable){
      await shown('[data-action="quiet"]')
      await snap('device')
      await pick('[data-action="quiet"]')
      await p.evaluate(()=>{window.AudioContext=window.realAudioContext})
      assert.equal(await p.getAttribute('#mute','aria-label'),'Reconnect audio')
    }
    await shown('#overlay[data-type="results"]')
    assert.equal(await p.textContent('#modal-heading'),'Ride complete')
    await snap('results')
    const initialScore=await p.innerText('.final-score')
    const details='.score-detail summary'
    if(kind==='desktop'){
      await p.focus(details)
      await p.keyboard.press('Enter')
    }else await pick(details)
    await shown('.score-detail[open]')
    const points=await p.locator('.score-detail b').allTextContents()
    assert.equal(points.length,7)
    assert.equal(points.reduce((sum,n)=>sum+Number(n.replace(/\D/g,'')),0),
      Number((await p.textContent('.final-score strong')).replace(/\D/g,'')))
    await snap('score-detail')
    await pick(details)
    await shown('.score-detail:not([open])')
    if(kind==='desktop')await p.keyboard.press('d')
    else await pick('#review')
    await shown('#run-summary')
    assert.equal(await p.textContent('#modal-heading'),'Ride review')
    assert.equal(await p.getAttribute('[data-trace="player"]','aria-pressed'),'true')
    await snap('review')
    await pick('#map-more')
    assert.equal(await p.getAttribute('[data-view="board"]','aria-pressed'),'true')
    assert.equal(await p.locator('#map-table tbody tr').count(),local.passes)
    await pick('[data-trace="test"]')
    assert.equal(await p.getAttribute('[data-trace="test"]','aria-pressed'),'true')
    if(!touch){
      const [download]=await Promise.all([p.waitForEvent('download'),pick('#map-save')])
      const data=JSON.parse(file(await download.path()))
      assert.equal(data.version,5)
      checkInstruments(data.analysis)
      assert.equal(data.title,'Local track')
      assert.ok(Array.isArray(data.player.releases))
      assert.ok(!('spectrum' in data.analysis)&&!('seed' in data.analysis))
      assert.ok(!JSON.stringify(data).includes('scenerySeed'))
      assert.equal(data.tide.metersPerSecond.length,Math.ceil(local.seconds/data.tide.intervalSeconds)+1)
      assert.ok(data.tide.metersPerSecond.every(v=>Number.isFinite(v)&&v>0))
      assert.equal(data.world.name,await p.textContent('#destination strong'))
      assert.ok(data.player)
      assert.equal(data.player.totals.score,0)
      assert.deepEqual(Object.values(data.player.totals.breakdown),[0,0,0,0,0,0,0])
      assert.ok(Array.isArray(data.player.flights))
      assert.equal(data.player.totals.presses,0)
      assert.equal(data.player.passes.length,local.passes)
      assert.ok(data.analysis.plan.reference.holds.length>0)
      assert.equal(data.player.holds.length,0)
    }
    await pick('[data-trace="player"]')
    await snap('review-detail')
    if(touch)await pick('#close')
    else await p.keyboard.press('Escape')
    await shown('#overlay[data-type="results"]')
    assert.equal(await p.innerText('.final-score'),initialScore)
    console.log(kind,'review checked')

    await p.evaluate(()=>{
      const overlay=document.querySelector('#overlay')
      window.restarted=false
      new MutationObserver((changes,observer)=>{
        if (changes.some(c=>c.oldValue==null&&c.attributeName==='hidden')){
          window.restarted=true
          observer.disconnect()
        }
      }).observe(overlay,{attributes:true,attributeOldValue:true,attributeFilter:['hidden']})
    })
    await pick('[data-action="restart"]')
    await p.waitForFunction(()=>window.restarted)
    await shown('#overlay[data-type="results"]')
    assert.equal(await p.evaluate(()=>window.charts.length),prior+1)
    await pick('[data-action="home"]')
    await named('Local take')
    assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes('Local take')),false)
    if(kind==='desktop'){
      await p.reload({waitUntil:'domcontentloaded'})
      await named('Iron Tide')
      assert.equal(await p.getAttribute('#game','data-rider'),'2')
      assert.equal(await focused(),'start')
      await p.keyboard.press('Enter')
      assert.equal(await focused(),'ride')
      await p.keyboard.press('Enter')
      await shown('#hud')
      assert.equal(await p.textContent('#now-playing'),'Iron Tide')
      await p.keyboard.press('Escape')
      await pick('[data-action="home"]')
      await shown('#main-menu')
      await waiting()
    }
    if(single)assert.deepEqual(activity,['/'])
    if(kind==='desktop')assert.ok(activity.some(p=>p.endsWith('.wasm'))&&activity.some(p=>p.includes('small0-a'))&&activity.some(p=>p.includes('small0-b')))
    assert.deepEqual(rejected,[])
    assert.deepEqual(faults,[])
    report.push({kind,syncMs,home,firstWorld,local,review:true,riders:true,previewAndSettings:kind==='desktop'||touch,mixedInput:kind==='desktop',offlineEmulation:single&&engine!=='webkit',requests:activity.length,errors:faults,rejected})
    console.log(kind,'passed')
  }catch(e){console.error(kind,faults,rejected);await snap('failure').catch(()=>{});throw e}
  finally{await context.close()}
}
try{
  const args=process.argv.slice(2)
  const profiles=['desktop','offline','touch','unavailable']
  const cases=profiles.filter(x=>args.includes(x))
  for(const name of cases.length?cases:profiles)await check(name)
  if(out)writeFileSync(join(out,'browser.json'),JSON.stringify({engine,browser:b.version(),report},null,2))
}finally{await b.close()}

function checkInstruments({instruments:r,listening,duration}){
  assert.equal(r.version,1)
  assert.deepEqual(Object.keys(r.summary),['bass','guitar','piano','synth','strings','vocals','kick','snare','cymbals'])
  assert.equal(r.summary.vocals.detected,0)
  assert.ok(!('lanes' in r)&&!('affinity' in r))
  const events=new Map()
  let previous=-1
  for(const e of r.events){
    assert.ok(e.instrument in r.summary&&r.summary[e.instrument].available)
    assert.ok(e.peak>=previous&&e.start>=0&&e.peak>=e.start&&e.end>=e.peak&&e.end<=duration)
    for(const n of [e.confidence,e.onset,e.sustain,e.prominence])assert.ok(n>=0&&n<=1)
    if(e.instrument==='vocals')assert.equal(e.status,'tentative')
    previous=e.peak
    events.set(e.source+':'+e.origin,e)
  }
  assert.equal(events.size,r.events.length)
  assert.equal(r.events.filter(e=>e.source==='transients').length,listening.transients.length)
  assert.equal(r.events.filter(e=>e.source==='parts'&&e.status==='detected').length,listening.parts.length)
  for(const item of listening.events)if(['transients','parts'].includes(item.source)){
    assert.equal(events.get(item.source+':'+item.origin)?.peak,item.peak)
  }
}
