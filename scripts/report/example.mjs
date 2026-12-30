/** Export a reproducible demo from Review your ride in the actual game.
 * Only Sundrift's bundled Afterglow is eligible for the embedded example.
 * An optional second argument keeps the full local test export for QA. */
import { chromium } from 'playwright'
import { readFileSync as file,writeFileSync as save,existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { digest } from '../benchmark-bundle.mjs'
const [out,full]=process.argv.slice(2)
assert.ok(out)
const ref=JSON.parse(file('reports/game.json')).data.tracks.afterglow
assert.equal(ref.audioSha256,digest(file('assets/afterglow.mp3')))
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const b=await chromium.launch({executablePath,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],timeout:180000})
try{
  const c=await b.newContext({viewport:{width:720,height:450},reducedMotion:'reduce'})
  const p=await c.newPage(),errors=[]
  p.setDefaultTimeout(280000)
  p.on('pageerror',err=>errors.push(err.message))
  const url='https://sundrift.invalid/'
  let requests=0
  await c.route('**/*',r=>{
    requests++
    if(r.request().url()!==url)return r.abort()
    return r.fulfill({path:'dist/play.html',contentType:'text/html; charset=utf-8'})
  })
  await p.addInitScript(()=>{
    window.Worker=class extends Worker{
      constructor(...args){super(...args)
        this.addEventListener('message',e=>{const chart=e.data.chart??e.data;if(chart.beats)window.testChart=chart})
      }
    }
    window.clock=0
    window.AudioContext=class extends OfflineAudioContext {
      constructor(){super(2,48000,48000)}
      get state(){return 'running'}
      get currentTime(){return window.clock}
    }
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>window.playFrame?window.pending.push(fn):raf(fn)
    window.pending=[]
  })
  await p.goto(url)
  await p.locator('#start').click()
  await p.waitForSelector('#ride:enabled')
  await p.keyboard.press('d')
  await p.waitForSelector('#song-plot')
  await p.keyboard.press('Escape')
  await c.setOffline(true)
  console.log('Ready')
  const {holds,beats,crests}=await p.evaluate(()=>{
    const c=window.testChart
    const waves=c.plan.peaks.filter(w=>w.start>=0&&w.start<c.duration)
    return {holds:c.plan.reference.holds,beats:[...c.beats.slice(0,c.tempo.length)],crests:waves.map(w=>w.start)}
  })
  const presses=holds.map(h=>h.start),releases=holds.map(h=>h.end)
  const changes=[]
  for(const [i,t] of presses.entries()){
    if(i%9===6)continue
    const offset=[.03,.22,-.28,.05,.12,-.51,.1,-.12,.28][i%9]
    const start=Math.max(0,t+offset)
    const end=Math.min(ref.duration-.001,(releases[i]??ref.duration)+offset)
    if(end>start)changes.push([start,'Space',true],[end,'Space',false])
  }
  for(let i=8;i<beats.length;i+=21){
    const at=beats[i]+[.014,.18,-.038,-.135,.069][(i-8)/21%5]
    if(at>0&&at<ref.duration)changes.push([at,'ShiftLeft',true],[at,'ShiftLeft',false])
  }
  changes.sort((a,b)=>a[0]-b[0])
  await p.evaluate(()=>{window.playFrame=true;document.getElementById('ride').click()})
  await p.waitForSelector('#hud:visible')
  await p.waitForFunction(()=>window.pending.length>0,undefined,{polling:100})
  await p.evaluate(([steps,end])=>{
    for(const [t,code,on] of steps){
      window.clock=t+.018
      window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
    }
    window.clock=end+.03
    const callbacks=window.pending.splice(0)
    window.playFrame=false
    for(const cb of callbacks)cb(performance.now())
  },[changes,ref.duration])
  await p.waitForSelector('#review')
  console.log('Results')
  await p.evaluate(()=>document.querySelector('#review').click())
  await p.waitForSelector('#run-summary')
  await p.evaluate(()=>document.querySelector('#map-more').click())
  const [exported]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>document.querySelector('#map-save').click())])
  const raw=file(await exported.path()),result=JSON.parse(raw)
  assert.deepEqual(errors,[])
  assert.equal(requests,1)
  assert.equal(result.title,'Afterglow')
  assert.ok([3,4].includes(result.version))
  const {title,player,analysis:a}=result
  assert.deepEqual(a.plan.peaks.filter(p=>p.start>=0&&p.start<a.duration).map(p=>p.start),crests)
  assert.equal(a.plan.reference.passes.length,crests.length-1)
  assert.ok(player.holds.length>10&&player.contacts.length>10&&player.boosts.some(x=>x.accepted)&&player.boosts.some(x=>!x.accepted))
  const reduced={title,version:result.version,player,recording:ref.audioSha256,exportHash:digest(raw),analysis:{
    beats:a.beats,duration:a.duration,bpm:a.bpm,timing:a.timing,attacks:a.attacks,phrases:a.phrases.map(s=>({start:s.start})),downbeats:a.downbeats,
    sections:a.sections.map(s=>({start:s.start,launch:s.launch})),plan:{reference:a.plan.reference,peaks:a.plan.peaks}}}
  save(out,JSON.stringify(reduced,null,2)+'\n')
  if(full)save(full,raw)
  console.log('Export',title,player.totals)
}finally{await b.close()}
