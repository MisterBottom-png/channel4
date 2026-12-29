/** A second cold run of the unmodified production pipeline. The comparison
 * controller is supplied with the earlier measurements only after import. */
import { readFileSync as file,writeFileSync as save,renameSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { bundle,digest } from '../../../benchmark-bundle.mjs'
const [W,R,out]=process.argv.slice(2)
const read=f=>JSON.parse(file(f,'utf8'))
const main=read('reports/game.json').data
const audit=read('reports/all-courses.json')
const all=[]
for(const [k,folder] of [['latest-game',''],['archival-latest','pd'],['stlouis-latest','pd'],['piano-final','net/waves'],
  ['quartet-final','quartet/waves'],['schubert-game','schubert/waves']]){
  const ref=k==='latest-game'?main:read(join(W,k+'.json')).data
  assert.deepEqual(ref.pipeline,main.pipeline)
  for(const [id,r] of Object.entries(ref.tracks)){
    const p=r.controls.presses,close=p.some((t,i)=>t-p[i-1]<=1.5+1e-8)
    all.push({id,r,close,path:folder?join(R,folder,r.path):r.path})
  }
}
all.sort((a,b)=>+b.close-+a.close||a.r.duration-b.r.duration)
assert.equal(all.length,98)
assert.equal(new Set(all.map(v=>v.r.audioSha256)).size,98)
assert.equal(all.filter(x=>x.close).length,9)
const src='scripts/research/input/press/'
const sources=['reports/game.json','reports/all-courses.json',...['PROTOCOL.md','run.mjs','entry.ts'].map(p=>src+p)]
const hashes=Object.fromEntries(sources.map(p=>[p,digest(file(p))]))
for(const [p,h] of Object.entries(main.pipeline))assert.equal(digest(file(p)),h,p)
for(const x of all){
  assert.equal(digest(file(x.path)),x.r.audioSha256)
  assert.equal(audit.perTrack[x.id].file,x.r.audioSha256)
}
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const data=existsSync(out)?read(out):{browser:main.browser,hashes,items:{}}
assert.deepEqual(data.hashes,hashes)
const b=await chromium.launch({executablePath,args:['--disable-dev-shm-usage'],timeout:180000})
try{
  assert.equal(b.version(),data.browser)
  const code=await bundle(false,false,src+'entry.ts')
  const p=await b.newPage()
  const errors=[]
  let workers=0
  p.setDefaultTimeout(300000)
  p.on('worker',()=>workers++)
  p.on('pageerror',err=>errors.push(err.message))
  await p.context().setOffline(true)
  await p.setContent('<!doctype html><input type="file">')
  await p.addScriptTag({type:'module',content:code})
  await p.waitForFunction(()=>typeof window.recheck==='function')
  for(const {id,r,path} of all){
    if(data.items[id])continue
    const count=workers
    await p.setInputFiles('input',path)
    const result=await p.evaluate(c=>window.recheck(c),r.controls)
    const {duration,affected,rows,crests,beats,launch}=result
    const first=rows[0],expected=r.policies.apex
    assert.deepEqual(errors,[])
    assert.ok(workers>count)
    assert.equal(duration,r.duration)
    assert.deepEqual(launch,r.launches)
    assert.deepEqual(crests,r.crests)
    assert.deepEqual(beats,r.beats)
    assert.equal(first.score,expected.score)
    assert.equal(first.smooth,expected.smooth)
    assert.equal(first.misses,expected.miss)
    assert.equal(first.perfect,expected.perfect)
    assert.equal(first.presses,expected.presses)
    const ref=expected.crossings.slice(1)
    assert.equal(first.passes.length,ref.length)
    const residual=Math.max(0,...first.passes.map((t,i)=>Math.abs(t-ref[i])*1e3))
    assert.ok(residual<1e-5,'Crossing deviation '+residual)
    delete first.passes
    data.items[id]={duration,sha:r.audioSha256,crests:crests.length,launches:launch.length,residual,affected,rows}
    save(out+'.part',JSON.stringify(data))
    renameSync(out+'.part',out)
    console.log(Object.keys(data.items).length,id,first.score,rows[1].score,rows[2].score,rows[1].misses,affected.length,residual)
  }
}finally{await b.close()}
