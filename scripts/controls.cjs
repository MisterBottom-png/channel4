/** Regression for input changes faster than consecutive rendered frames.
 * Exercise the shipped application with a controlled Web Audio clock. The
 * exported ride review is emitted by the game, with no simulation hooks.
 * Usage after npm run build: SOFTWARE=1 node scripts/controls.cjs [out.json] */
const {fixture,assert,prepareCourse}=require('./isolated.cjs')
const {readFileSync,writeFileSync}=require('node:fs')

async function check(p){
  await prepareCourse(p)
  await p.evaluate(()=>{window.manual=true})
  await p.evaluate(()=>new Promise(r=>window.originalFrame(()=>window.originalFrame(r))))
  const pick=async s=>p.evaluate(s=>document.querySelector(s).click(),s)
  const ready=async s=>p.waitForFunction(s=>!!document.querySelector(s),s,{polling:100})
  await pick('#ride')
  await ready('.in-ride #hud:not([hidden])')
  const seen=await p.evaluate(()=>{
    const results=[]
    const key=(t,code,down)=>{
      window.clock=t+.018
      window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      sample()
    }
    const pointer=(t,pointerId,type,pointerType='touch')=>{
      window.clock=t+.018
      document.getElementById('game').dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType,pointerId,button:0,buttons:type==='pointerdown'?1:0}))
      sample()
    }
    const sample=()=>{
      const pad=document.getElementById('dive')
      if(pad.classList.contains('pressing')!==(pad.getAttribute('aria-pressed')==='true'))throw Error('Incorrect pad state')
      results.push(Number(pad.classList.contains('pressing')))
    }
    // Two short taps and an overlapping key, mouse and touch chord. No
    // animation frame runs between any of the presses and releases.
    key(.10,'Space',true)
    key(.15,'Space',false)
    key(.25,'KeyS',true)
    key(.30,'KeyS',false)
    key(.46,'ArrowDown',true)
    pointer(.58,88,'pointerdown')
    key(.62,'ArrowDown',false)
    pointer(.71,89,'pointerdown')
    pointer(.79,88,'pointercancel')
    pointer(.925,89,'lostpointercapture')
    pointer(1.05,91,'pointerdown','mouse')
    pointer(1.225,91,'pointermove','mouse')
    pointer(2.42,92,'pointerdown')
    pointer(2.7,92,'pointerup')
    window.clock=110
    window.q.splice(0).forEach(f=>f(performance.now()+320))
    return results
  })
  assert.deepEqual(seen,[1,0,1,0,1,1,1,1,1,0,1,0,1,0])
  await ready('#overlay[data-type="results"]')
  await pick('#review')
  await ready('#map-save')
  const [download]=await Promise.all([p.waitForEvent('download'),pick('#map-save')])
  const data=JSON.parse(readFileSync(await download.path()))
  const expected=[[.10,.15],[.25,.30],[.46,.925],[1.05,1.225],[2.42,2.7]]
  const {holds}=data.player
  assert.equal(holds.length,expected.length)
  const errors=holds.flatMap(({start,end},i)=>[start-expected[i][0],end-expected[i][1]])
  const maxMs=1000*Math.max(...errors.map(Math.abs))
  assert.ok(maxMs<=1000/120+.001,'A release was delayed past a physics tick')
  const report={engine:process.env.TEST_ENGINE||'chromium',world:data.world.name,
    test:'Controlled audio clock with no intervening animation frame',expected,holds,maxMs,seen}
  console.log(report)
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n')
}
fixture(check,{viewport:{width:720,height:405},touch:false,before:async p=>p.addInitScript(()=>{
  window.clock=0
  window.AudioContext=class extends OfflineAudioContext {
    constructor(){super(2,48000,48000)}
    get currentTime(){return window.clock}
    get state(){return 'running'}
  }
  window.originalFrame=requestAnimationFrame.bind(window)
  window.q=[]
  window.requestAnimationFrame=cb=>window.manual?window.q.push(cb):window.originalFrame(cb)
})}).catch(e=>{console.error(e.message.slice(0,800),e.stack?.slice(-500));process.exitCode=1})
