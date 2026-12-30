/** Offline end-to-end checks on the portable, anonymised study. */
import {readFileSync as file,existsSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
import {sha,seal} from '../inputs.mjs'
const [name,folder,id]=process.argv.slice(2)
const contents=file(name,'utf8')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
      args:['--disable-dev-shm-usage','--disable-background-networking']})
const result={source:sha(contents),browser:browser.version(),checks:[]}
try{
 for(const [width,height] of [[1280,920],[390,844],[320,568],[844,390]]){
    const context=await browser.newContext({offline:true,isMobile:width<960,hasTouch:width<960,
               viewport:{width,height},reducedMotion:'reduce'})
    const p=await context.newPage()
    const requests=[],exceptions=[]
    p.on('request',r=>requests.push(r.resourceType()))
    p.on('pageerror',e=>exceptions.push(String(e.message)))
    p.on('console',m=>{if(m.type()==='error')exceptions.push(m.text().slice(0,200))})
    await p.setContent(contents)
    assert.deepEqual(exceptions,[])
    const get=x=>p.locator('#'+x)
    const stats=await p.evaluate(()=>{
       const e=k=>document.querySelectorAll(k).length
       return {notes:e('.dots i'),ok:e('.dots i.on'),panels:e('#panel option'),gates:e('#gates tbody tr'),
               lost:e('#gates .bad'),files:e('#recordings tbody tr'),wide:document.documentElement.scrollWidth,
               input:[...document.querySelectorAll('select')].every(t=>t.labels.length>0&&t.offsetHeight>=44)}
    })
    assert.deepEqual(stats,{notes:684,ok:74,panels:20,gates:28,lost:5,files:75,wide:width,input:true})
    if(width>350&&height>500)await p.screenshot({path:join(folder,id+'-'+width+'.png')})
    const checks=await p.evaluate(()=>{
       const change=(name,v)=>{
          const e=document.getElementById(name)
          e.value=v;e.dispatchEvent(new Event('change'))
       }
       const tests={tables:0,charts:0,errors:[]}
       const inspect=(name,expected)=>{
          const t=document.getElementById(name)
          if(t.querySelectorAll('tbody tr').length!==expected||/NaN|undefined|Infinity|null/.test(t.textContent))
             tests.errors.push([name,t.textContent.slice(0,60)])
       }
       const panels=document.getElementById('panel')
       for(const option of panels.options){
          change('panel',option.value)
          for(const j of ['all','0','1','2'])for(const m of ['wide','strict']){
             change('metric',j);change('timing',m)
             inspect('scores',option.index<10?4:3)
             inspect('simultaneous',option.index<10?4:3)
             tests.tables+=2
          }
       }
       for(const panel of document.getElementById('curvepanel').options){
          change('curvepanel',panel.value)
          for(const k of [0,1,2]){
             change('instrument',String(k))
             const g=document.querySelector('#plot svg')
             if(g.querySelectorAll('circle').length<3||/NaN|undefined|Infinity/.test(g.outerHTML))
                tests.errors.push([panel.value,k])
             tests.charts++
          }
       }
       return tests
    })
    assert.deepEqual(exceptions,[])
    assert.deepEqual(checks,{tables:320,charts:12,errors:[]})
    await get('panel').selectOption('hidden')
    await get('metric').selectOption('1')
    await get('timing').selectOption('wide')
    assert((await get('simultaneous').textContent()).includes('32 / 72 (44.44%)'))
    assert((await get('scores').textContent()).includes('46.39%'))
    await get('curvepanel').selectOption('stress-dev')
    await get('instrument').selectOption('1')
    if(width>350&&height>500)await p.locator('.chart').screenshot({path:join(folder,id+'-'+width+'-pr.png')})
    await get('worse').focus()
    await p.keyboard.press('Space')
    assert.equal(await get('recordings').locator('tbody tr').count(),2)
    assert.equal(await get('recordings').locator('tbody td').first().textContent(),'Q16')
    await get('comparison').selectOption('old')
    assert.equal(await get('recordings').locator('tbody tr').count(),3)
    await get('group').selectOption('quartet')
    assert.equal(await get('recordings').locator('tbody tr').count(),2)
    if(width<960)await get('worse').tap()
    else await get('worse').click()
    assert.equal(await get('recordings').locator('tbody tr').count(),16)
    assert.deepEqual(exceptions,[]);assert.deepEqual(requests,[])
    result.checks.push({width,height,stats,checks,requests:requests.length})
    console.log(width,height,checks.tables,checks.charts)
    await context.close()
 }
 seal(join(folder,id+'.json'),result)
}finally{await browser.close()}
