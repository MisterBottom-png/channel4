/** Exercise the embedded research dashboard with no access to the Internet.
 * Run after scripts/verification.mjs and scripts/report/build.mjs. */
import { chromium } from 'playwright'
import { existsSync, mkdirSync,readFileSync as file } from 'node:fs'
import { strict as assert } from 'node:assert'
const html=process.argv[2]||'../Sundrift-Results.html'
const output=process.argv[3]
if(output)mkdirSync(output,{recursive:true})
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
;(async()=>{
 const b=await chromium.launch({executablePath,args:['--disable-dev-shm-usage'],timeout:180000})
 const errors=[]
 try{
  const c=await b.newContext({viewport:{width:1250,height:1090}})
  const p=await c.newPage()
  const url='https://local.invalid/'
  let n=0
  await c.route('**/*',r=>{
    n++
    if(r.request().url()!==url){errors.push(r.request().url());return r.abort()}
    return r.fulfill({path:html,contentType:'text/html; charset=utf-8'})
  })
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  p.setDefaultTimeout(180000)
  await p.goto(url);await c.setOffline(true)
  await p.evaluate(()=>document.fonts.ready)
  console.log('Initial errors',errors)
  assert.deepEqual(errors,[])
  const shot=async (label,where)=>{if(!output)return
    if(where)await p.locator(where).evaluate(el=>el.scrollIntoView({block:'start'}))
    else await p.evaluate(()=>scrollTo(0,0))
    await p.screenshot({path:output+'/'+label+'.png'})
  }
  async function checkSources(prefix){
    const choices=await p.locator('#reference option').evaluateAll(opts=>opts.map(v=>v.value))
    assert.ok(choices.includes('jazz')&&choices.includes('piano'))
    for(const choice of choices){
      await p.locator('#reference').selectOption(choice)
      const details=p.locator('#recordDetails')
      const table=p.locator('#human tbody tr')
      const n=await table.count()
      assert.ok(n>1,'Empty result for '+choice)
      assert.ok(await details.isVisible())
      const expand=p.locator('#expandRecord')
      await expand.click()
      assert.ok(await p.locator('#refExtra').isVisible())
      const contents=await p.locator('#listening').innerText()
      assert.doesNotMatch(contents,/NaN|undefined|Infinity|\[object Object\]/)
      assert.ok(await p.locator('#refExtra tbody tr').count()>1)
      if(prefix)await shot(prefix+choice,'#recordTitle')
      const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
      assert.ok(w[0]<=w[1]+1,[choice,...w].join(' '))
      await expand.click()
      assert.ok(await p.locator('#refExtra').isHidden())
    }
    await p.locator('#reference').selectOption('jazz')
    console.log('Verified',choices.join(', '))
  }
  assert.equal(await p.locator('#coasts button').count(),6)
  assert.equal(await p.innerText('#surf-title'),'Iron Tide')
  assert.match(await p.innerText('#measures'),/96.7 km\/h/)
  await shot('handling-desktop')
  await p.locator('[data-coast="paper-skies"]').click()
  assert.equal(await p.innerText('#surf-title'),'Paper Skies')
  assert.match(await p.innerText('#measures'),/133 ms/)
  await p.locator('[data-go=pulse]').click()
  assert.match(await p.innerText('#pulse-values'),/39%/)
  assert.match(await p.innerText('#pulse-values'),/±28 ms/)
  assert.match(await p.innerText('#pulse-accuracy'),/99\.33%/)
  assert.equal(await p.locator('#pulse-courses tbody tr').count(),6)
  const sets=await p.locator('#pulse-set option').evaluateAll(options=>options.map(t=>t.value))
  assert.ok(sets.includes('project'))
  for(const name of sets.reverse()){
    if(sets.length>1)await p.selectOption('#pulse-set',name)
    const txt=await p.innerText('#pulse-transfer')
    assert.ok(txt.includes('Completed rides')&&!/(?:undefined|NaN|—)/.test(txt))
    assert.equal(txt.includes('Downbeat F1'),!['quartets','schubert'].includes(name))
    assert.match(await p.innerText('#pulse-changes'),/Beat F1/)
  }
  await shot('pulse-desktop')
  await p.locator('#pulse-bpm').fill('40')
  assert.match(await p.innerText('#pulse-values'),/17%/)
  await p.selectOption('#pulse-state','free')
  assert.ok(await p.isDisabled('#pulse-bpm'))
  assert.match(await p.innerText('#pulse-copy'),/at any time/)
  await p.selectOption('#pulse-state','beat')
  await p.locator('#pulse-bpm').fill('155')
  await p.locator('[data-go=timing]').click()
  await shot('desktop')
  console.log(await p.locator('#inspect').innerText())
  await p.locator('#scale').selectOption('close')
  await p.locator('#rider').selectOption('early')
  await p.locator('#track').selectOption('parallax')
  const before=await p.locator('#inspect').innerText()
  await p.locator('#next').click()
  assert.notEqual(before,await p.locator('#inspect').innerText())
  await p.locator('#chart').click({position:{x:190,y:130}})
  await shot('close')
  if(await p.locator('#interactions').isVisible()){
    await p.locator('#interactions summary').click()
    const variants=await p.locator('#perturbation option').evaluateAll(opts=>opts.map(v=>v.value))
    assert.ok(variants.length>=10)
    for(const k of variants){
      await p.locator('#perturbation').selectOption(k)
      assert.equal(await p.locator('#inputs .active').count(),1)
      assert.doesNotMatch(await p.locator('#interactions').innerText(),/NaN|undefined|Infinity/)
    }
    await p.locator('#perturbation').selectOption('jitter150')
    await shot('inputs','#interactions')
    await p.locator('#presentation summary').click()
    assert.equal(await p.locator('#display tbody tr').count(),7)
    await shot('frames','#presentation')
  }
  if(await p.locator('#outputCheck').isVisible()){
    await p.locator('#outputCheck summary').click()
    assert.equal(await p.locator('#fifo tbody tr').count(),6)
    assert.doesNotMatch(await p.locator('#fifo').innerText(),/NaN|undefined|Infinity/)
    if(await p.locator('#syncCheck').isVisible()){
      assert.equal(await p.locator('#clockSummary tbody tr').count(),6)
      const songs=await p.locator('#outputSong option').evaluateAll(a=>a.map(e=>e.value))
      assert.equal(songs.length,6)
      for(const b of ['chromium','firefox','webkit']){
        await p.locator('#outputEngine').selectOption(b)
        for(const s of songs){
          await p.locator('#outputSong').selectOption(s)
          assert.ok(await p.locator('#clockCrests tbody tr').count()>0)
          assert.doesNotMatch(await p.locator('#syncCheck').innerText(),/NaN|undefined|Infinity/)
        }
      }
      await shot('audio-sync','#syncCheck')
    }
    await shot('output','#outputCheck')
  }
  await p.locator('[data-go=listening]').click()
  assert.equal(await p.locator('#genre tbody tr').count(),11)
  assert.equal(await p.locator('#models tbody tr').count(),6)
  await p.locator('#set').selectOption('reference')
  if(await p.locator('#groupCheck').isVisible()){
    await p.locator('#groupCheck summary').click()
    assert.equal(await p.locator('#clipGroups tbody tr').count(),4)
    assert.equal(await p.locator('#wholeGroups tbody tr').count(),5)
    assert.doesNotMatch(await p.locator('#groupCheck').innerText(),/NaN|undefined|Infinity/)
    await shot('grouping','#groupCheck')
    await p.locator('#groupCheck summary').click()
  }
  for(const [id,rows] of [['labelCheck',{meterMatch:5,meterSplit:2}],['fmaCheck',{fmaRecord:6,fmaResults:2,fmaRide:2}]]){
    const box=p.locator('#'+id)
    if(!await box.isVisible())continue
    await box.locator('summary').click()
    for(const [key,n] of Object.entries(rows))assert.equal(await box.locator('#'+key+' tbody tr').count(),n)
    if(await box.locator('#fmaExternal').isVisible())assert.equal(await box.locator('#fmaGroups tbody tr').count(),8)
    assert.doesNotMatch(await box.innerText(),/NaN|undefined|Infinity/)
    await shot(id,'#'+id)
    await box.locator('summary').click()
  }
  assert.equal(await p.locator('#songs tbody tr').count(),6)
  await shot('reference')
  await checkSources('wide-')
  if(await p.locator('#contourCheck').isVisible()){
    await p.locator('#contourCheck summary').click()
    assert.equal(await p.locator('#pitchScores tbody tr').count(),3)
    assert.equal(await p.locator('#curveScores tbody tr').count(),6)
    assert.doesNotMatch(await p.locator('#contourCheck').innerText(),/NaN|undefined|Infinity/)
    await shot('pitch','#contourCheck')
  }
  if(await p.locator('#phaseCheck').isVisible()){
    await p.locator('#phaseCheck summary').click()
    assert.equal(await p.locator('#phaseScores tbody tr').count(),8)
    assert.doesNotMatch(await p.locator('#phaseScores').innerText(),/NaN|undefined|Infinity/)
    if(await p.locator('#phaseRecordings').isVisible()){
      assert.equal(await p.locator('#phasePerformance tbody tr').count(),8)
      assert.doesNotMatch(await p.locator('#phasePerformance').innerText(),/NaN|undefined|Infinity/)
    }
    await shot('phase','#phaseCheck')
  }
  await p.locator('[data-go=course]').click()
  await shot('safety')
  if(await p.locator('#wholeCourse').isVisible()){
    await p.locator('#wholeCourse summary').click()
    assert.equal(await p.locator('#allCoursePlay tbody tr').count(),7)
    assert.equal(await p.locator('#allCourseGuards tbody tr').count(),7)
    assert.equal(await p.locator('#allCourseDecisions tbody tr').count(),6)
    assert.doesNotMatch(await p.locator('#wholeCourse').innerText(),/NaN|undefined|Infinity/)
    await shot('all-courses','#wholeCourse')
  }
  if(await p.locator('#pressCheck').isVisible()){
    await p.locator('#pressCheck summary').click()
    assert.equal(await p.locator('#pressDetail tbody tr').count(),9)
    assert.equal(await p.locator('#pressScore tbody tr').count(),8)
    assert.equal(await p.locator('#pressRide tbody tr').count(),8)
    assert.doesNotMatch(await p.locator('#pressCheck').innerText(),/NaN|undefined|Infinity/)
    await shot('press-limit','#pressCheck')
  }
  await p.locator('#devices summary').click()
  assert.equal(await p.locator('#pwa tbody tr').count(),3)
  assert.equal(await p.locator('#decoder tbody tr').count(),12)
  if(await p.locator('#apiCheck').isVisible())assert.equal(await p.locator('#api tbody tr').count(),6)
  await shot('browsers','#devices')
  await p.locator('#kind').selectOption('bar')
  assert.ok(await p.locator('#decisions tbody tr').count()>100)
  await p.locator('#course .system').selectOption('quick')
  assert.equal(await p.locator('#timing .system').inputValue(),'quick')
  await p.locator('#kind').selectOption('major')
  await p.locator('#course .system').selectOption('game')
  await p.locator('#timing .system').evaluate(el=>el.value='game')
  await p.locator('[data-go=personal]').click()
  await shot('compare','#personal')
  const example=JSON.parse(file('reports/afterglow-ride.json'))
  const events=await p.locator('#observe option').evaluateAll(o=>o.map(x=>x.value))
  assert.ok(['landing','boost','lift','cross','dive','wave'].every(x=>events.includes(x)))
  for(const name of events){
    await p.locator('#observe').selectOption(name)
    assert.equal(await p.locator('#logbook .active').count(),1)
    const pick=p.locator('#ridePick')
    if(Number(await pick.getAttribute('max'))){
      await p.locator('#nextEvent').click()
      assert.equal(await pick.inputValue(),'1')
      await p.locator('#prevEvent').click()
      assert.equal(await pick.inputValue(),'0')
    }
    await p.locator('#extent').selectOption('0')
    await p.locator('#runGraph').click({position:{x:217,y:108}})
    await p.locator('#extent').selectOption('8')
    assert.doesNotMatch(await p.locator('#personal').innerText(),/NaN|undefined|Infinity/)
  }
  const payload=(data,name='ride.json')=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  const input=p.locator('#rideFile')
  for(const bad of [{version:2},false,{version:4},{version:4,player:{},title:'Bad data',analysis:{duration:900}},{version:3,player:{},title:'Bad data',analysis:{duration:900}}]){
    await input.setInputFiles(payload(bad))
    await p.waitForSelector('#rideWarning:visible')
    assert.equal(await p.textContent('#rideName'),'Afterglow')
  }
  const free={...example,version:4,title:'Flow test',
    analysis:{...example.analysis,timing:[{start:0,end:105,mode:'free'}],attacks:[{time:3.71,strength:.8}]},
    player:{...example.player,boosts:[{time:3.87,accepted:true,beat:null,offset:null,grade:'flow'}]}}
  await input.setInputFiles(payload(free))
  await p.waitForFunction(()=>document.getElementById('rideName').textContent==='Flow test')
  await p.locator('#observe').selectOption('boost')
  assert.match(await p.locator('#runFocus').innerText(),/Flow/i)
  assert.match(await p.locator('#runStats').innerText(),/No graded taps/i)
  assert.doesNotMatch(await p.locator('#personal').innerText(),/NaN|undefined|Infinity/)
  const peak=example.analysis.sections.find(s=>s.launch).start
  const flight={peak,takeoffAt:peak+.01,offset:-.071,result:'perfect',takeoff:950,airtime:560,landing:405,seconds:4}
  await input.setInputFiles(payload({...example,version:4,title:'Lift test',player:{...example.player,flights:[flight]}}))
  await p.waitForFunction(()=>document.getElementById('rideName').textContent==='Lift test')
  await p.locator('#observe').selectOption('lift')
  const event=await p.locator('#runFocus').innerText()
  assert.match(event,/71 ms early/i)
  assert.match(event,/1,?915/)
  const release={input:5,time:5+1/120,valley:5.03,offset:-.03,scoreOffset:-.025,beat:null,beatOffset:null,timingPoints:81,result:'smooth'}
  const v5={...example,version:5,title:'Two clocks',player:{...example.player,releases:[release]}}
  await input.setInputFiles(payload(v5))
  await p.waitForFunction(()=>document.getElementById('rideName').textContent==='Two clocks')
  await p.locator('#observe').selectOption('valley')
  const valley=await p.locator('#runFocus').innerText()
  assert.match(valley,/30 ms early/i)
  assert.match(valley,/25 ms early/i)
  assert.match(valley,/81 pts/i)
  await p.locator('#observe').selectOption('rhythm')
  assert.match(await p.locator('#runFocus').innerText(),/No grade/i)
  await input.setInputFiles(payload({...v5,player:{...v5.player,releases:[{...release,offset:8}]}}))
  await p.waitForSelector('#rideWarning:visible')
  assert.equal(await p.textContent('#rideName'),'Two clocks')
  await input.setInputFiles(payload({...example,version:3,title:'Older ride'}))
  await p.waitForFunction(()=>document.getElementById('rideName').textContent==='Older ride')
  assert.equal(await p.locator('#observe option[value="valley"]').count(),0)
  await p.locator('#sampleRide').click()
  await input.setInputFiles(payload({...example,title:'Slow <em>ride</em>'}))
  await p.waitForSelector('#sampleRide:visible')
  assert.equal(await p.textContent('#rideName'),'Slow <em>ride</em>')
  assert.equal(await p.locator('#rideName em').count(),0)
  assert.equal(await p.isVisible('#rideWarning'),false)
  if(process.argv[4]){
    await input.setInputFiles(process.argv[4])
    await p.waitForFunction(()=>document.getElementById('rideName').textContent==='Afterglow')
    assert.equal(await p.isVisible('#rideWarning'),false)
  }
  await p.locator('#sampleRide').click()
  await p.evaluate(obj=>{
    const d=new DataTransfer()
    d.items.add(new File([JSON.stringify(obj)],'export.json',{type:'application/json'}))
    window.dispatchEvent(new DragEvent('drop',{dataTransfer:d,cancelable:true}))
  },{...example,version:4,title:'Hands off',player:{contacts:[],passes:[],holds:[],boosts:[]}})
  await p.waitForFunction(()=>document.getElementById('rideName').textContent==='Hands off')
  assert.equal(await p.locator('#observe option[value=landing]').count(),0)
  await p.locator('#sampleRide').click()
  assert.equal(await p.textContent('#rideName'),'Afterglow')
  console.log('Verified file picker, drop, bad inputs, reset and event lanes',events)
  for(const w of [390,320,768,1024]){
    await p.setViewportSize({width:w,height:w===390?1000:895})
    for(const id of ['handling','pulse','course','listening','personal','timing']){
      await p.locator('[data-go='+id+']').click()
      if(id==='timing'){
        await p.locator('#scale').selectOption('all')
        await p.locator('#rider').selectOption('apex')
      }
      if(w===390)await shot(id)
      if(id==='listening')await checkSources(w===390?'small-':null)
      const width=await p.evaluate(()=>document.documentElement.scrollWidth)
      assert.ok(width<=w+1,[id,width,w].join(' '))
    }
  }
  const tests=await p.evaluate(()=>{
    let count=0
    for(const syst of ['quick','game'])for(const controller of Object.keys(names))for(const key of tracks){
      version=syst;rider=controller;song=key
      const now=points(version)
      if(!now.length||!now.every(z=>Number.isFinite(z.x)&&Number.isFinite(z.error)))throw Error('Missing points')
      count++
    }
    return count
  })
  assert.equal(tests,420)
  assert.equal(n,1);assert.deepEqual(errors,[])
  console.log({tests,n,errors})
 }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
