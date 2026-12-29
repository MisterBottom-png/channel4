/** Offline sampling of a free → regular transition in a local recording.
 * Run from the project root after building. Outputs must be kept private. */
const {fixture,assert}=require('../../isolated.cjs')
const {mkdirSync,writeFileSync}=require('node:fs')
const {join,resolve,relative}=require('node:path')
const [file,out]=process.argv.slice(2)
assert.ok(file&&out&&relative(process.cwd(),resolve(out)).startsWith('..'),'Provide a local file and external output directory')
mkdirSync(out,{recursive:true})
const reduced=process.argv.includes('--reduced')
const small=process.argv.includes('--portrait')
const viewport=small?{width:412,height:865}:{width:960,height:540}
const init=(reduce)=>{
  if(reduce)localStorage.setItem('sundrift.1.reduced','true')
  window.now=0
  window.AudioContext=class extends OfflineAudioContext {
    constructor(){super(2,48000*2,48000)}
    get currentTime(){return window.now}
    get state(){return 'running'}
  }
  window.Worker=class extends Worker{
    constructor(...args){super(...args)
      this.addEventListener('message',e=>{if(e.data.beats)window.song=e.data})
    }
  }
  window.next=requestAnimationFrame.bind(window)
  window.queue=[]
  window.stepping=false
  window.requestAnimationFrame=cb=>window.stepping?window.queue.push(cb):window.next(cb)
}
fixture(async p=>{
  p.setDefaultTimeout(900000)
  const before=await p.evaluate(()=>{window.song=null;return Date.now()})
  await p.setInputFiles('#audio-file',file)
  await p.waitForSelector('#ride:enabled')
  await p.keyboard.press('d')
  await p.waitForFunction(()=>window.song?.timing&&document.querySelector('#song-plot'))
  const sequence=await p.evaluate(()=>{
    const {timing,beats,plan}=window.song
    const j=timing.findIndex((s,i)=>s.mode==='transition'&&timing[i-1]?.mode==='free'&&timing[i+1]?.mode==='beat'&&
      s.start-timing[i-1].start>6&&timing[i+1].end-s.end>6)
    if(j<0)throw Error('Choose a recording with free timing leading to a sustained pulse')
    const entry=timing[j]
    const n=beats.findIndex(t=>t>entry.start-5.38)
    const free=(beats[n]+beats[n+1])/2
    const steady=beats.find(t=>t>entry.end+2.2)
    window.events=plan.reference.holds.flatMap(h=>[[h.start,'Space',true],[h.end,'Space',false]])
    for(const t of [free,steady])window.events.push([t,'ShiftLeft',true],[t+.04,'ShiftLeft',false])
    window.events.sort((a,b)=>a[0]-b[0])
    return {entry,steady,free,misses:plan.checked.misses,at:Date.now(),neural:window.song.tracking.neural}
  })
  const {entry,steady,free}=sequence
  assert.ok(sequence.neural&&!sequence.misses)
  console.log('Analyzed',sequence.at-before,'ms',entry)
  await p.locator('#map-more').click()
  await p.locator('[data-view="timing"]').click()
  assert.ok(await p.locator('#map-table tbody tr').count()>=3)
  await p.locator('#map-range').evaluate((input,t)=>{input.value=t;input.dispatchEvent(new Event('input'))},entry.start)
  await p.screenshot({path:join(out,'timing.png')})
  await p.keyboard.press('Escape')
  await p.waitForSelector('#overlay[hidden]',{state:'attached'})
  await p.evaluate(()=>{window.stepping=true;window.frame=performance.now()+800;document.querySelector('#ride').click()})
  await p.waitForSelector('#hud:visible')
  await p.evaluate(()=>new Promise(r=>window.next(()=>window.next(r))))
  const shots=[],center=(entry.start+entry.end)*.5
  const frames=[free-.6,free+.14,entry.start-.24,entry.start+.2,center,entry.end-.18,entry.end+.14,steady-.14,steady,steady+.18]
  for(const [idx,t] of frames.entries()){
    const data=await p.evaluate(t=>{
      while(window.events.length&&window.events[0][0]<=t){
        const [at,code,down]=window.events.shift()
        window.now=at+.018
        window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      }
      window.now=t+.018
      window.frame+=29
      for(const cb of window.queue.splice(0))cb(window.frame)
      const mode=window.song.timing.find(s=>t>=s.start&&t<s.end).mode
      const btn=document.querySelector('#boost')
      return {t,mode,label:btn.querySelector('b').textContent,charge:btn.style.getPropertyValue('--charge'),
        pulse:Number(btn.style.getPropertyValue('--pulse')),reduced:document.querySelector('#game').classList.contains('reduced')}
    },t)
    await p.screenshot({path:join(out,'frame'+String(idx).padStart(2,'0')+'.png')})
    console.log(idx,data.mode,t.toFixed(2),data.label,data.charge,data.pulse.toFixed(2))
    assert.equal(data.reduced,reduced)
    assert.equal(data.label,data.mode==='beat'?'Beat boost':'Flow boost')
    if(idx===1||idx===8)assert.ok(parseFloat(data.charge)<65)
    if(reduced)assert.equal(data.pulse,0)
    shots.push(data)
  }
  assert.equal(new Set(shots.map(s=>s.mode)).size,3)
  writeFileSync(join(out,'inspect.json'),JSON.stringify(shots,null,2))
},{viewport,touch:small,before:p=>p.addInitScript(init,reduced)}).catch(e=>{console.error(e);process.exitCode=1})
