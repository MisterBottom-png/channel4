import { chromium,firefox,webkit } from 'playwright'
import { readFileSync as file,writeFileSync as save,existsSync,renameSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { bundle,digest } from '../../benchmark-bundle.mjs'
import { quantile } from '../../statistics.mjs'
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
const entry='scripts/research/output/entry.ts'
const reports=Object.fromEntries(['previous','game'].map(k=>[k,JSON.parse(file('reports/'+k+'.json')).data]))
const keys=Object.keys(reports.game.tracks).filter(k=>reports.game.tracks[k].path.startsWith('assets/'))
assert.equal(keys.length,6)
const paths=['reports/game.json','reports/previous.json',entry,...['PROTOCOL.md','device.c','isolated.sh','measure.mjs'].map(k=>'scripts/research/output/'+k)]
const hashes=Object.fromEntries(paths.map(k=>[k,digest(file(k))]))
for(const [p,h] of Object.entries(reports.game.pipeline))assert.equal(digest(file(p)),h,p)
const executablePath=engine==='chromium'?(process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)):binary.executablePath()
// Chromium's Playwright default would discard all audio samples before
// reaching the dedicated FIFO. Use the private test output for this run.
const b=await binary.launch({executablePath,headless:!process.env.HEADFUL,args,
  ignoreDefaultArgs:engine==='chromium'?['--mute-audio']:[],timeout:180000})
const initial={pilot,cutoff,capacity,engine,version:b.version(),hashes,runs:[]}
const info=existsSync(out)?JSON.parse(file(out)):initial
const dist=x=>({count:x.length,median:quantile(x),p95:quantile(x,.95),min:Math.min(...x),max:Math.max(...x)})
try{
  assert.deepEqual({...info,runs:[]},{...initial,runs:[]})
  const code={}
  for(const name of ['previous','game'])code[name]=await bundle(name==='previous',false,entry)
  for(const [idx,key] of keys.entries()){
    if(pilot&&idx>0)break
    for(const name of idx%2?['game','previous']:['previous','game']){
      if(info.runs.some(x=>x.key===key&&x.name===name))continue
      const ref=reports[name].tracks[key],data=file(ref.path)
      assert.equal(digest(data),ref.audioSha256)
      const c=await b.newContext()
      const p=await c.newPage()
      p.setDefaultTimeout(180000)
      const errors=[]
      p.on('pageerror',err=>errors.push(err.message))
      const base='https://timing.invalid/'
      await c.route('**/*',async r=>{
        const url=r.request().url()
        if(url.startsWith('blob:'+base))return r.continue() // in-memory worker
        if(url===base)return r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><button>Play signals</button><canvas width=96 height=24></canvas>'})
        if(url===base+'favicon.ico')return r.fulfill({status:204})
        if(url===base+'track.mp3')return r.fulfill({contentType:'audio/mpeg',body:data})
        errors.push('Unexpected request '+url.slice(0,92))
        return r.abort()
      })
      await p.goto(base)
      await p.addScriptTag({type:'module',content:code[name]})
      await p.waitForFunction(()=>typeof window.load==='function')
      const meta=await p.evaluate(([idx,cutoff])=>window.load('/track.mp3',idx,cutoff),[idx,cutoff])
      if(name==='game')assert.equal(meta.neural,true)
      const count=reader().length
      console.log('Playing',engine,name,key,meta.sampleRate,meta.crests.length,meta.signals.length)
      await p.locator('button').click()
      const {ctxRate,start,points,intervals,timers}=await p.evaluate(()=>window.measured)
      await c.close()
      assert.deepEqual(errors,[])
      const markers=reader().slice(count).map(row=>{
        const [kind,at,frame,late,lost,block,tick]=row.split(' ')
        assert.equal(kind,'PIP')
        return {at:+at-start,frame:+frame,late:+late,lost:+lost,block:+block,tick:+tick}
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
      const runs={key,name,hash:ref.audioSha256,ctxRate,rate:meta.sampleRate,scheduled,full,exact,maxDelta,
        intervals:dist(intervals),timerOffset:dist(timers),frames,markers,diagnostics,errorsMs}
      info.runs.push(runs)
      save(out+'.part',JSON.stringify(info,null,2))
      renameSync(out+'.part',out)
      console.log('Result',name,key,full,exact,maxDelta,'frames',intervals.length,'markers',markers.length,
        'signed',quantile(errorsMs),'p95abs',quantile(errorsMs.map(z=>Math.abs(z)),.95),diagnostics)
    }
  }
}finally{await b.close()}
