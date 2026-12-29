/** Observe browser-provided graph and output clocks on a dedicated output.
 * No recording and no microphone. The timing probe produces silence. */
import { chromium,firefox,webkit } from 'playwright'
import { existsSync,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { quantile } from '../../statistics.mjs'
const engine=process.env.TEST_ENGINE||'chromium'
const type={chromium,firefox,webkit}[engine]
const executablePath=engine==='chromium'?(process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)):type.executablePath()
const args=engine==='chromium'?['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']:[]
const b=await type.launch({headless:!process.env.HEADFUL,executablePath,args,timeout:180000})
const result={browser:b.version(),engine,trials:[]}
try{
  const c=await b.newContext()
  await c.setOffline(true)
  const p=await c.newPage()
  p.setDefaultTimeout(180000)
  p.on('pageerror',err=>console.error(err.message))
  await p.setContent('<button type="button">Measure clocks</button>')
  for(const hint of ['interactive','playback']){
    await p.evaluate(hint=>{
      document.querySelector('button').onclick=async()=>{
        const ctx=new AudioContext({latencyHint:hint})
        window.collect=(async()=>{
          const src=ctx.createConstantSource()
          src.offset.value=0;src.connect(ctx.destination);src.start()
          const fail=new Promise((_,reject)=>setTimeout(()=>reject(new Error('Audio did not resume')),8000))
          await Promise.race([ctx.resume(),fail])
          const started=performance.now(),rows=[]
          let last=-1,frames=0
          do{
            await new Promise(resolve=>setTimeout(resolve,16))
            const graph=ctx.currentTime,stamp=ctx.getOutputTimestamp?.(),now=performance.now()
            if(graph===last)continue
            last=graph;frames++
            if(now-started<400)continue
            const age=stamp?.performanceTime?now-stamp.performanceTime:null
            const reported=age!=null?stamp.contextTime+Math.max(0,age/1000):null
            const valid=age!==null&&age>=-50&&age<500&&reported>=graph-.8&&reported<=graph+.05
            rows.push({age,graph,gap:valid?1000*(graph-Math.min(graph,reported)):null,
              base:ctx.baseLatency!=null?1000*ctx.baseLatency:null,estimate:ctx.outputLatency!=null?1000*ctx.outputLatency:null})
          }while(performance.now()-started<5600&&rows.length<225)
          src.stop()
          await ctx.close()
          return {rows,frames,sampleRate:ctx.sampleRate}
        })()
      }
    },hint)
    await p.locator('button').click()
    const {rows,frames,sampleRate}=await p.evaluate(()=>window.collect)
    assert.ok(frames>2,'Audio clock did not advance')
    function summarize(key){
      const samples=rows.map(r=>r[key]).filter(Number.isFinite)
      return {valid:samples.length,median:quantile(samples),p05:quantile(samples,.05),p95:quantile(samples,.95)}
    }
    const s={hint,sampleRate,count:rows.length,graphUpdates:frames,base:summarize('base'),
      estimate:summarize('estimate'),age:summarize('age'),gap:summarize('gap')}
    result.trials.push(s)
    console.log(engine,hint,rows.length,s.gap.valid,s.base.median,s.estimate.median,s.age.median,s.gap.median,s.gap.p95)
  }
}finally{await b.close()}
if(process.argv[2])save(process.argv[2],JSON.stringify(result,null,2)+'\n')
