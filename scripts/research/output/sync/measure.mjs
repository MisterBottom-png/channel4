/** Audio sync trial. Use a fresh observer and a separate test signal before
 * any trials. Keep the two settings fixed across all six recordings. */
import { chromium,firefox,webkit } from 'playwright'
import { readFileSync as file,writeFileSync as save,existsSync,renameSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { bundle,digest } from '../../../benchmark-bundle.mjs'
import { quantile } from '../../../statistics.mjs'
import { adjustment } from '../../../../src/output-clock.ts'

const [engine,out,flag]=process.argv.slice(2)
const pilot=flag==='--pilot',cutoff=pilot?8:42
const device=process.env.SUN_DEVICE
assert.ok(out&&device&&process.env.PULSE_SINK==='sundrift_test')
const binary={chromium,firefox,webkit}[engine]
assert.ok(binary)
const args=engine==='chromium'?['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']:[]
const reader=()=>file(device,'utf8').trim().split('\n')
const capacity=Number(reader()[0].split(' ')[1])
assert.equal(capacity,4096)
const entry='scripts/research/output/sync/entry.ts'
const report=JSON.parse(file('reports/game.json')).data
const keys=Object.keys(report.tracks).filter(k=>report.tracks[k].path.startsWith('assets/'))
assert.equal(keys.length,6)
const paths=['reports/game.json','reports/output.json',entry,
  ...['PROTOCOL.md','device.c','isolated-sync.sh','sync/measure.mjs','sync/PROTOCOL.md','sync/CALIBRATION.md'].map(k=>'scripts/research/output/'+k),
  ...Object.keys(report.pipeline),'src/output-clock.ts','src/sync-panel.ts','src/sync.css']
const hashes=Object.fromEntries(paths.map(k=>[k,digest(file(k))]))
for(const [p,h]of Object.entries(report.pipeline)){
  if(!['src/sound.ts','src/main.ts','src/interface.ts','src/song-map.ts'].includes(p))assert.equal(hashes[p],h,p)
}
const executablePath=engine==='chromium'?(process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)):binary.executablePath()
const code=await bundle(false,false,entry)
const b=await binary.launch({executablePath,headless:!process.env.HEADFUL,args,
  ignoreDefaultArgs:engine==='chromium'?['--mute-audio']:[],timeout:180000})
const initial={pilot,cutoff,capacity,engine,version:b.version(),hashes,calibration:[],runs:[]}
const info=existsSync(out)?JSON.parse(file(out)):structuredClone(initial)
const dist=x=>({count:x.length,median:quantile(x),p95:quantile(x,.95),min:Math.min(...x),max:Math.max(...x)})
function checkpoint(){
  save(out+'.part',JSON.stringify(info,null,2))
  renameSync(out+'.part',out)
}
function observed(count,start){
  return reader().slice(count).map(row=>{
    const [kind,at,frame,late,lost,block,tick]=row.split(' ')
    assert.equal(kind,'PIP')
    return {at:+at-start,frame:+frame,late:+late,lost:+lost,block:+block,tick:+tick}
  })
}
async function trial(data,prepare){
  const c=await b.newContext()
  const p=await c.newPage()
  const errors=[]
  p.setDefaultTimeout(180000)
  p.on('pageerror',err=>errors.push(err.message))
  const base='https://timing.invalid/'
  await c.route('**/*',async r=>{
    const url=r.request().url()
    if(url.startsWith('blob:'+base))return r.continue()
    if(url===base)return r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><button>Play signals</button><canvas width=96 height=24></canvas>'})
    if(url===base+'favicon.ico')return r.fulfill({status:204})
    if(url===base+'track.mp3'&&data)return r.fulfill({contentType:'audio/mpeg',body:data})
    errors.push('Unexpected request '+url.slice(0,92))
    return r.abort()
  })
  await p.goto(base)
  await p.addScriptTag({type:'module',content:code})
  await p.waitForFunction(()=>typeof window.calibrate==='function'&&typeof window.load==='function')
  const meta=await prepare(p)
  const count=reader().length
  await p.locator('button').click()
  const result=await p.evaluate(()=>window.measured)
  await c.close()
  assert.deepEqual(errors,[])
  return {...result,meta,markers:observed(count,result.start)}
}
try{
  assert.deepEqual({...info,calibration:[],runs:[]},initial)
  while(info.calibration.length<3&&!info.calibration.at(-1)?.full){
    console.log('Calibrating',engine,info.calibration.length+1)
    const {ctxRate,pulses,markers}=await trial(null,p=>p.evaluate(()=>window.calibrate()))
    const full=pulses.length===12&&markers.length===12&&pulses.every((p,i)=>p.index===i)
    const residual=full?pulses.map((p,i)=>p.seen-markers[i].at):[]
    const setting=full?adjustment(-quantile(residual)):null
    info.calibration.push({ctxRate,pulses,markers,full,residual,setting})
    checkpoint()
    console.log('Measured',pulses.length,markers.length,'setting',setting,'ms')
  }
  const observation=info.calibration.at(-1)
  assert.ok(observation.full,'No complete calibration sequence')
  for(const [idx,key]of keys.entries()){
    if(pilot&&idx>0)break
    for(const name of idx%2?['adjusted','auto']:['auto','adjusted']){
      if(info.runs.some(x=>x.key===key&&x.name===name))continue
      const ref=report.tracks[key],data=file(ref.path)
      assert.equal(digest(data),ref.audioSha256)
      const setting=name==='auto'?0:observation.setting
      const {meta,ctxRate,start,points,intervals,timers,markers}=await trial(data,async p=>{
        const m=await p.evaluate(([idx,t,shift])=>window.load('/track.mp3',idx,t,shift),[idx,cutoff,setting])
        assert.equal(m.neural,true)
        console.log('Playing',engine,name,setting,key,m.sampleRate,m.crests.length,m.signals.length)
        return m
      })
      const scheduled=meta.signals.slice(1,-1)
      const full=markers.length===meta.signals.length&&points.length===scheduled.length
      const exact=JSON.stringify(meta.crests)===JSON.stringify(ref.crests)
      const maxDelta=meta.crests.length===ref.crests.length?Math.max(...meta.crests.map((t,i)=>Math.abs(t-ref.crests[i])*1000)):null
      const frames=points.map(({seen,...r})=>({...r,seen:seen-start}))
      const span=(meta.signals.at(-1)-meta.signals[0])*1000
      const diagnostics=full?{endpointDrift:markers.at(-1).at-markers[0].at-span,
        sampleDrift:(markers.at(-1).frame-markers[0].frame)/48-span,
        stalled:markers.at(-1).lost-markers[0].lost,
        wallChange:markers.at(-1).at-markers[0].at-(markers.at(-1).tick-markers[0].tick),
        lateBlocks:markers.at(-1).late-markers[0].late,
        maxBlock:Math.max(...markers.slice(1).map(z=>z.block))}:undefined
      const errorsMs=full?frames.map((x,i)=>x.seen-markers[i+1].at):[]
      if(full)assert.deepEqual(frames.map(x=>x.t),scheduled)
      const runs={key,name,setting,hash:ref.audioSha256,ctxRate,rate:meta.sampleRate,scheduled,full,exact,maxDelta,
        intervals:dist(intervals),timerOffset:dist(timers),frames,markers,diagnostics,errorsMs}
      info.runs.push(runs)
      checkpoint()
      console.log('Result',name,key,full,exact,maxDelta,'frames',intervals.length,'markers',markers.length,
        'signed',quantile(errorsMs),'p95abs',quantile(errorsMs.map(z=>Math.abs(z)),.95),diagnostics)
    }
  }
}finally{await b.close()}
