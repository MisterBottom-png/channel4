/** Compare two complete cold production imports. Only elapsed processing time
 * is removed from each recording. Report the first changed key on failure
 * without writing audio or personal material to disk. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { digest } from '../../../benchmark-bundle.mjs'

const [prefix,out,prior]=process.argv.slice(2)
assert.ok(prefix&&out,'Usage: node scripts/research/output/sync/equivalence.mjs NEW_PREFIX RESULT.json [PREVIOUS_DATA_DIR]')
const read=p=>JSON.parse(file(p,'utf8'))
const main=read('reports/game.json').data
const sets=[['latest-game',21,'reports/game.json'],['quick',21,'reports/quick.json']]
if(prior)for(const [key,n] of [['archival-latest',1],['stlouis-latest',1],['piano-final',39],['quartet-final',16],
  ['schubert-game',20],['meter-game',6]])sets.push([key,n,join(prior,key+'.json')])
const next=read(prefix+'latest-game.json').data.pipeline
const changes=Object.keys(next).filter(k=>next[k]!==main.pipeline[k])
const expected=['src/main.ts','src/interface.ts','src/sound.ts','src/song-map.ts','src/output-clock.ts','src/sync-panel.ts']
assert.deepEqual(changes.sort(),expected.sort())
for(const k in main.pipeline)assert.ok(next[k])
for(const [path,h]of Object.entries(next))assert.equal(digest(file(path)),h,path)
const seen=new Set()
const report={method:'Cold local import, neural (quick scan separately), analysis, preflight and ten gameplay simulations. Every recording key except elapsed processing time must agree exactly.',
  version:main.version,browser:main.browser,historical:main.pipeline,pipeline:next,changes,collections:{},matched:0,quick:0,
  simulations:0,completed:0,crests:0,launches:0}
for(const [name,n,path]of sets){
  const before=read(path),after=read(prefix+name+'.json')
  const row=report.collections[name]={tracks:0,seconds:0,simulations:0,completed:0,crests:0,launches:0,checksums:{}}
  for(const key of ['browser','version','quick','baseline'])assert.equal(before.data[key],after.data[key])
  assert.equal(after.data.baseline,false)
  assert.equal(after.data.quick,name==='quick')
  assert.equal(after.data.browser,main.browser)
  assert.deepEqual(before.data.pipeline,main.pipeline)
  assert.deepEqual(after.data.pipeline,next)
  for(const key of ['labelled','overall','groups'])assert.deepEqual(before[key],after[key])
  const a=before.data.tracks,b=after.data.tracks
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort())
  assert.equal(Object.keys(b).length,n)
  for(const [key,r]of Object.entries(b)){
    const {ms:oldMs,...x}=a[key],{ms:newMs,...y}=r
    assert.ok(oldMs>=0&&newMs>=0)
    assert.deepEqual(Object.keys(x).sort(),Object.keys(y).sort())
    for(const field of Object.keys(x))assert.deepEqual(x[field],y[field],name+' / '+key+' / '+field)
    const actual=digest(JSON.stringify(y))
    assert.equal(digest(JSON.stringify(x)),actual)
    assert.equal(!!y.tracking?.neural,name!=='quick')
    assert.equal(Object.keys(y.policies).length,10)
    if(name!=='quick'){
      assert.ok(!seen.has(y.audioSha256))
      seen.add(y.audioSha256)
    }
    row.checksums[key]={audio:y.audioSha256,allMeasuredFieldsExceptRuntime:actual}
    row.tracks++
    row.seconds+=y.duration
    row.simulations+=Object.keys(y.policies).length
    row.completed+=Object.values(y.policies).filter(v=>v.completed).length
    row.crests+=y.crests.length
    row.launches+=y.launches.length
  }
  assert.equal(row.simulations,row.completed)
  report[name==='quick'?'quick':'matched']+=row.tracks
  for(const field of ['simulations','completed','crests','launches'])report[field]+=row[field]
  console.log(name,row.tracks,row.completed,row.crests,row.launches)
}
assert.equal(report.matched,prior?104:21)
assert.equal(report.quick,21)
assert.equal(report.simulations,(report.matched+report.quick)*10)
save(out,JSON.stringify(report,null,2)+'\n')
