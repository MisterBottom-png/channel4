/** Functional and offline checks on the standalone numerical report. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,existsSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {sha} from '../inputs.mjs'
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
    p.setDefaultTimeout(7500)
    const requests=[],exceptions=[]
    p.on('request',r=>requests.push(r.resourceType()))
    p.on('pageerror',e=>exceptions.push(String(e.message)))
    p.on('console',m=>{if(m.type()==='error')exceptions.push(m.text().slice(0,200))})
    await p.setContent(contents)
    assert.deepEqual(exceptions,[])
    const get=x=>p.locator('#'+x)
    const tab=async v=>p.getByRole('button',{name:v,exact:true}).first().click()
    const fit=async k=>{
      const state=await p.evaluate(()=>{
        const e=document.documentElement
        return [e.scrollWidth,document.querySelectorAll('select:not([disabled])').length,
          [...document.querySelectorAll('select, input')].every(x=>x.labels.length>0&&x.offsetHeight>=44),
          /NaN|undefined|Infinity/.test(document.body.innerText)]
      })
      assert.equal(state[0],width,k+' overflow at '+width)
      assert(state[2]);assert.equal(state[3],false)
      assert.deepEqual(exceptions,[])
    }
    await fit('landing')
    const values=await p.locator('.val').allTextContents()
    assert.deepEqual(values,['76.06%','85.67%','68.38%','799'])
    if(width>350&&height>500)await p.screenshot({path:join(folder,id+'-'+width+'.png')})
    const panels=await get('panel').locator('option').count()
    const final=await p.evaluate(()=>data.status==='Final')
    if(final)assert.equal(panels,24)
    await get('panel').selectOption('hidden')
    await get('family').selectOption('Snare')
    assert((await p.locator('.val').allTextContents()).includes('46.39%'))
    await get('tolerance').selectOption('25')
    await fit('classes')
    const combinations=await p.evaluate(()=>{
       let tests=0
       for(const key of sets)for(const family of families)for(const w of ['25','50']){
          const group=data.panels[key][w][family]
          if(group.length!==2)throw Error('Missing panels')
          if(group[0][1]!==group[1][1])throw Error('Mismatched targets')
          if(!group.every(row=>Number.isFinite(unit(row).rate)))throw Error('Invalid rate')
          tests++
       }
       return tests
    })
    await tab('Triples')
    await get('tolerance').selectOption('50')
    assert((await p.locator('.val').allTextContents()).includes('19.01%'))
    for(const choice of ['all','drs','muldjord','development']){
       await get('kit').selectOption(choice)
       await fit('triple '+choice)
    }
    await tab('Quiet hits')
    assert.equal(await p.locator('.dot').count(),684)
    assert.equal(await p.locator('.dot.matched').count(),74)
    await get('tolerance').selectOption('25')
    assert.equal(await p.locator('.dot.matched').count(),67)
    await fit('quiet')
    await tab('Checks')
    if(final)assert.equal(await p.locator('section.card').count(),7)
    await fit('limits')
    await tab('All data')
    await get('collection').selectOption('dev-quiet')
    await get('search').fill('matched')
    await p.waitForFunction(()=>document.querySelector('.pages span')?.innerText.includes('141 matching rows'))
    await fit('all data')
    await get('next').click()
    await p.waitForFunction(()=>document.querySelector('.pages span')?.innerText.endsWith('2 / 4'))
    await get('prev').click()
    await p.locator('#dataroot thead button').first().click()
    const [download]=await Promise.all([p.waitForEvent('download'),get('save').click()])
    const csv=file(await download.path(),'utf8')
    assert.equal(csv.trimEnd().split('\n').length,142)
    assert.equal(download.suggestedFilename(),'dev-quiet-filtered.csv')
    const summary=await p.evaluate(async(all)=>{
       let count=0,total=0
       const files=Object.keys(data.data)
       for(const id of all?files:['targets','dev-quiet','transfer-panels'].filter(k=>files.includes(k))){
          const v=await getData(id)
          count++;total+=v.rows.length
          if(v.rows.length!==data.data[id].n||v.rows.some(t=>t.length!==v.labels.length))throw Error('Invalid '+id)
       }
       if(all&&data.total!==total)throw Error('Missing rows')
       return {count,total}
    },width===1280||width===390)
    assert.deepEqual(requests,[])
    assert.deepEqual(exceptions,[])
    result.checks.push({width,height,panels,combinations,views:5,requests:requests.length,exceptions:exceptions.length,...summary})
    console.log(JSON.stringify(result.checks.at(-1)))
    await context.close()
 }
 console.log(result.browser,result.source)
}finally{await browser.close()}
