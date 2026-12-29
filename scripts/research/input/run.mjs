/** Recreate the additional timing sensitivity results. The browser has no
 * network access. The only paths opened are the 21 project recordings. */
import { readFileSync as file,writeFileSync as save,existsSync,renameSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { bundle,digest } from '../../benchmark-bundle.mjs'
const [out]=process.argv.slice(2)
if(!out)throw Error('Provide a local file for the raw measurements')
const read=path=>JSON.parse(file(path))
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage'],timeout:180000})
const entry='scripts/research/input/entry.ts'
const sources=['reports/game.json','reports/previous.json',entry,'scripts/research/input/PROTOCOL.md','scripts/research/input/run.mjs']
const hashes=Object.fromEntries(sources.map(p=>[p,digest(file(p))]))
const data=existsSync(out)?read(out):{version:1,hashes,browser:browser.version(),systems:{previous:{},game:{}}}
const dirty=[]
try{
  assert.deepEqual(data.hashes,hashes)
  assert.equal(data.browser,browser.version())
  for(const name of ['previous','game']){
    const reference=read('reports/'+name+'.json').data
    assert.equal(reference.browser,data.browser)
    assert.equal(reference.baseline,name==='previous')
    if(name==='game')for(const [p,hash] of Object.entries(reference.pipeline))assert.equal(digest(file(p)),hash,p)
    const page=await browser.newPage()
    page.setDefaultTimeout(180000)
    const faults=[]
    let workers=0
    page.on('worker',()=>workers++)
    page.on('console',m=>{if(m.type()==='error')faults.push(m.text())})
    page.on('pageerror',e=>faults.push(e.message))
    await page.context().setOffline(true)
    await page.setContent('<!doctype html><input type="file">')
    await page.addScriptTag({type:'module',content:await bundle(name==='previous',false,entry)})
    await page.waitForFunction(()=>typeof window.study==='function')
    for(const [key,r] of Object.entries(reference.tracks)){
      if(data.systems[name][key])continue
      assert.equal(digest(file(r.path)),r.audioSha256)
      const bundled=r.path.startsWith('assets/')
      assert.ok(bundled||r.path.startsWith('tests/'))
      const used=workers
      await page.setInputFiles('input',r.path)
      const x=await page.evaluate(([library,controls])=>window.study(library,controls),[bundled,r.controls])
      assert.ok(workers>used)
      assert.deepEqual(faults,[])
      if(name==='game')assert.equal(x.neural,true)
      const first=x.trials.delay0[0],original=r.policies.apex
      const sameCrests=JSON.stringify(x.crests)===JSON.stringify(r.crests)
      const replayMatches=first.score===original.score&&first.clean===original.smooth&&first.perfect===original.perfect&&first.miss===original.miss
      if(!sameCrests||!replayMatches)dirty.push(name+'/'+key)
      data.systems[name][key]={bundled,sameCrests,replayMatches,hash:r.audioSha256,...x}
      save(out+'.part',JSON.stringify(data)+'\n')
      renameSync(out+'.part',out)
      console.log(name,key,x.tracking,x.crests.length,first.score,original.score,sameCrests,replayMatches)
    }
    await page.close()
  }
}finally{await browser.close()}
console.log('Different from cold run',dirty)
